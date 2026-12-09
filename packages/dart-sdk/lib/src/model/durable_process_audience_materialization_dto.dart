//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_audience_materialization_dto.g.dart';

/// DurableProcessAudienceMaterializationDto
///
/// Properties:
/// * [estimated] - Server estimate; null when not yet estimated. Never a caller count.
/// * [committed] - Recipients with a committed recipient/channel operation
/// * [excluded] - Recipients excluded by policy at materialization
/// * [status]
@BuiltValue()
abstract class DurableProcessAudienceMaterializationDto
    implements
        Built<
          DurableProcessAudienceMaterializationDto,
          DurableProcessAudienceMaterializationDtoBuilder
        > {
  /// Server estimate; null when not yet estimated. Never a caller count.
  @BuiltValueField(wireName: r'estimated')
  num? get estimated;

  /// Recipients with a committed recipient/channel operation
  @BuiltValueField(wireName: r'committed')
  num get committed;

  /// Recipients excluded by policy at materialization
  @BuiltValueField(wireName: r'excluded')
  num get excluded;

  @BuiltValueField(wireName: r'status')
  DurableProcessAudienceMaterializationDtoStatusEnum get status;
  // enum statusEnum {  NOT_MATERIALIZED,  PARTIAL,  COMPLETE,  };

  DurableProcessAudienceMaterializationDto._();

  factory DurableProcessAudienceMaterializationDto([
    void updates(DurableProcessAudienceMaterializationDtoBuilder b),
  ]) = _$DurableProcessAudienceMaterializationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAudienceMaterializationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAudienceMaterializationDto> get serializer =>
      _$DurableProcessAudienceMaterializationDtoSerializer();
}

class _$DurableProcessAudienceMaterializationDtoSerializer
    implements PrimitiveSerializer<DurableProcessAudienceMaterializationDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAudienceMaterializationDto,
    _$DurableProcessAudienceMaterializationDto,
  ];

  @override
  final String wireName = r'DurableProcessAudienceMaterializationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAudienceMaterializationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.estimated != null) {
      yield r'estimated';
      yield serializers.serialize(
        object.estimated,
        specifiedType: const FullType.nullable(num),
      );
    }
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
      specifiedType: const FullType(
        DurableProcessAudienceMaterializationDtoStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAudienceMaterializationDto object, {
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
    required DurableProcessAudienceMaterializationDtoBuilder result,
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
                      DurableProcessAudienceMaterializationDtoStatusEnum,
                    ),
                  )
                  as DurableProcessAudienceMaterializationDtoStatusEnum;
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
  DurableProcessAudienceMaterializationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAudienceMaterializationDtoBuilder();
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

class DurableProcessAudienceMaterializationDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_MATERIALIZED')
  static const DurableProcessAudienceMaterializationDtoStatusEnum
  NOT_MATERIALIZED =
      _$durableProcessAudienceMaterializationDtoStatusEnum_NOT_MATERIALIZED;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const DurableProcessAudienceMaterializationDtoStatusEnum PARTIAL =
      _$durableProcessAudienceMaterializationDtoStatusEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const DurableProcessAudienceMaterializationDtoStatusEnum COMPLETE =
      _$durableProcessAudienceMaterializationDtoStatusEnum_COMPLETE;

  static Serializer<DurableProcessAudienceMaterializationDtoStatusEnum>
  get serializer =>
      _$durableProcessAudienceMaterializationDtoStatusEnumSerializer;

  const DurableProcessAudienceMaterializationDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessAudienceMaterializationDtoStatusEnum>
  get values => _$durableProcessAudienceMaterializationDtoStatusEnumValues;
  static DurableProcessAudienceMaterializationDtoStatusEnum valueOf(
    String name,
  ) => _$durableProcessAudienceMaterializationDtoStatusEnumValueOf(name);
}
