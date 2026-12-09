//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_custody_event_view_dto.g.dart';

/// IctCustodyEventViewDto
///
/// Properties:
/// * [id]
/// * [deviceId]
/// * [sequenceNo]
/// * [fromCustodianId]
/// * [toCustodianId]
/// * [effectiveAt]
/// * [reason]
/// * [actorId] - null only for backfilled rows
@BuiltValue()
abstract class IctCustodyEventViewDto
    implements Built<IctCustodyEventViewDto, IctCustodyEventViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  @BuiltValueField(wireName: r'sequence_no')
  int get sequenceNo;

  @BuiltValueField(wireName: r'from_custodian_id')
  String? get fromCustodianId;

  @BuiltValueField(wireName: r'to_custodian_id')
  String? get toCustodianId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// null only for backfilled rows
  @BuiltValueField(wireName: r'actor_id')
  String? get actorId;

  IctCustodyEventViewDto._();

  factory IctCustodyEventViewDto([
    void updates(IctCustodyEventViewDtoBuilder b),
  ]) = _$IctCustodyEventViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctCustodyEventViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctCustodyEventViewDto> get serializer =>
      _$IctCustodyEventViewDtoSerializer();
}

class _$IctCustodyEventViewDtoSerializer
    implements PrimitiveSerializer<IctCustodyEventViewDto> {
  @override
  final Iterable<Type> types = const [
    IctCustodyEventViewDto,
    _$IctCustodyEventViewDto,
  ];

  @override
  final String wireName = r'IctCustodyEventViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctCustodyEventViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'sequence_no';
    yield serializers.serialize(
      object.sequenceNo,
      specifiedType: const FullType(int),
    );
    yield r'from_custodian_id';
    yield object.fromCustodianId == null
        ? null
        : serializers.serialize(
            object.fromCustodianId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'to_custodian_id';
    yield object.toCustodianId == null
        ? null
        : serializers.serialize(
            object.toCustodianId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield object.actorId == null
        ? null
        : serializers.serialize(
            object.actorId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctCustodyEventViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required IctCustodyEventViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'sequence_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.sequenceNo = valueDes;
          break;
        case r'from_custodian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fromCustodianId = valueDes;
          break;
        case r'to_custodian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.toCustodianId = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.actorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctCustodyEventViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctCustodyEventViewDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
