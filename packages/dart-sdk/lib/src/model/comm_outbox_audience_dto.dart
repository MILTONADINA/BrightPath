//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_outbox_audience_dto.g.dart';

/// CommOutboxAudienceDto
///
/// Properties:
/// * [estimated] - Server estimate: the distinct learners asked for. Null when no estimate was recorded.
/// * [committed] - Recipients committed to the outbox
/// * [excluded] - Learners excluded because no current relationship exists for the purpose
/// * [status]
@BuiltValue()
abstract class CommOutboxAudienceDto
    implements Built<CommOutboxAudienceDto, CommOutboxAudienceDtoBuilder> {
  /// Server estimate: the distinct learners asked for. Null when no estimate was recorded.
  @BuiltValueField(wireName: r'estimated')
  num? get estimated;

  /// Recipients committed to the outbox
  @BuiltValueField(wireName: r'committed')
  num get committed;

  /// Learners excluded because no current relationship exists for the purpose
  @BuiltValueField(wireName: r'excluded')
  num get excluded;

  @BuiltValueField(wireName: r'status')
  CommOutboxAudienceDtoStatusEnum get status;
  // enum statusEnum {  NOT_MATERIALIZED,  PARTIAL,  COMPLETE,  };

  CommOutboxAudienceDto._();

  factory CommOutboxAudienceDto([
    void updates(CommOutboxAudienceDtoBuilder b),
  ]) = _$CommOutboxAudienceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommOutboxAudienceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommOutboxAudienceDto> get serializer =>
      _$CommOutboxAudienceDtoSerializer();
}

class _$CommOutboxAudienceDtoSerializer
    implements PrimitiveSerializer<CommOutboxAudienceDto> {
  @override
  final Iterable<Type> types = const [
    CommOutboxAudienceDto,
    _$CommOutboxAudienceDto,
  ];

  @override
  final String wireName = r'CommOutboxAudienceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommOutboxAudienceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'estimated';
    yield object.estimated == null
        ? null
        : serializers.serialize(
            object.estimated,
            specifiedType: const FullType.nullable(num),
          );
    yield r'committed';
    yield serializers.serialize(
      object.committed,
      specifiedType: const FullType(num),
    );
    yield r'excluded';
    yield serializers.serialize(
      object.excluded,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CommOutboxAudienceDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommOutboxAudienceDto object, {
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
    required CommOutboxAudienceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'estimated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.estimated = valueDes;
          break;
        case r'committed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.committed = valueDes;
          break;
        case r'excluded':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.excluded = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommOutboxAudienceDtoStatusEnum,
                    ),
                  )
                  as CommOutboxAudienceDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommOutboxAudienceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommOutboxAudienceDtoBuilder();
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

class CommOutboxAudienceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_MATERIALIZED')
  static const CommOutboxAudienceDtoStatusEnum NOT_MATERIALIZED =
      _$commOutboxAudienceDtoStatusEnum_NOT_MATERIALIZED;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const CommOutboxAudienceDtoStatusEnum PARTIAL =
      _$commOutboxAudienceDtoStatusEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const CommOutboxAudienceDtoStatusEnum COMPLETE =
      _$commOutboxAudienceDtoStatusEnum_COMPLETE;

  static Serializer<CommOutboxAudienceDtoStatusEnum> get serializer =>
      _$commOutboxAudienceDtoStatusEnumSerializer;

  const CommOutboxAudienceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CommOutboxAudienceDtoStatusEnum> get values =>
      _$commOutboxAudienceDtoStatusEnumValues;
  static CommOutboxAudienceDtoStatusEnum valueOf(String name) =>
      _$commOutboxAudienceDtoStatusEnumValueOf(name);
}
