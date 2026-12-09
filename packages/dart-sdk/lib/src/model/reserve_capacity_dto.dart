//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reserve_capacity_dto.g.dart';

/// ReserveCapacityDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [programmeId] - Programme the place is in
/// * [periodId] - Admission period of the place
@BuiltValue()
abstract class ReserveCapacityDto
    implements Built<ReserveCapacityDto, ReserveCapacityDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Programme the place is in
  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  /// Admission period of the place
  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  ReserveCapacityDto._();

  factory ReserveCapacityDto([void updates(ReserveCapacityDtoBuilder b)]) =
      _$ReserveCapacityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReserveCapacityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReserveCapacityDto> get serializer =>
      _$ReserveCapacityDtoSerializer();
}

class _$ReserveCapacityDtoSerializer
    implements PrimitiveSerializer<ReserveCapacityDto> {
  @override
  final Iterable<Type> types = const [ReserveCapacityDto, _$ReserveCapacityDto];

  @override
  final String wireName = r'ReserveCapacityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReserveCapacityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReserveCapacityDto object, {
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
    required ReserveCapacityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'programme_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReserveCapacityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReserveCapacityDtoBuilder();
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
