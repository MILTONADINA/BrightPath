//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_disclosed_cell_dto.g.dart';

/// AlumniOutcomesDisclosedCellDto
///
/// Properties:
/// * [key]
/// * [count]
/// * [suppressed]
/// * [reason]
@BuiltValue()
abstract class AlumniOutcomesDisclosedCellDto
    implements
        Built<
          AlumniOutcomesDisclosedCellDto,
          AlumniOutcomesDisclosedCellDtoBuilder
        > {
  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'count')
  num? get count;

  @BuiltValueField(wireName: r'suppressed')
  bool get suppressed;

  @BuiltValueField(wireName: r'reason')
  AlumniOutcomesDisclosedCellDtoReasonEnum? get reason;
  // enum reasonEnum {  BELOW_MIN_COHORT,  COMPLEMENTARY,  };

  AlumniOutcomesDisclosedCellDto._();

  factory AlumniOutcomesDisclosedCellDto([
    void updates(AlumniOutcomesDisclosedCellDtoBuilder b),
  ]) = _$AlumniOutcomesDisclosedCellDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesDisclosedCellDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesDisclosedCellDto> get serializer =>
      _$AlumniOutcomesDisclosedCellDtoSerializer();
}

class _$AlumniOutcomesDisclosedCellDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesDisclosedCellDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesDisclosedCellDto,
    _$AlumniOutcomesDisclosedCellDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesDisclosedCellDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesDisclosedCellDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield object.count == null
        ? null
        : serializers.serialize(
            object.count,
            specifiedType: const FullType.nullable(num),
          );
    yield r'suppressed';
    yield serializers.serialize(
      object.suppressed,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(
              AlumniOutcomesDisclosedCellDtoReasonEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesDisclosedCellDto object, {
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
    required AlumniOutcomesDisclosedCellDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.count = valueDes;
          break;
        case r'suppressed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.suppressed = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniOutcomesDisclosedCellDtoReasonEnum,
                    ),
                  )
                  as AlumniOutcomesDisclosedCellDtoReasonEnum?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesDisclosedCellDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesDisclosedCellDtoBuilder();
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

class AlumniOutcomesDisclosedCellDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BELOW_MIN_COHORT')
  static const AlumniOutcomesDisclosedCellDtoReasonEnum BELOW_MIN_COHORT =
      _$alumniOutcomesDisclosedCellDtoReasonEnum_BELOW_MIN_COHORT;
  @BuiltValueEnumConst(wireName: r'COMPLEMENTARY')
  static const AlumniOutcomesDisclosedCellDtoReasonEnum COMPLEMENTARY =
      _$alumniOutcomesDisclosedCellDtoReasonEnum_COMPLEMENTARY;

  static Serializer<AlumniOutcomesDisclosedCellDtoReasonEnum> get serializer =>
      _$alumniOutcomesDisclosedCellDtoReasonEnumSerializer;

  const AlumniOutcomesDisclosedCellDtoReasonEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesDisclosedCellDtoReasonEnum> get values =>
      _$alumniOutcomesDisclosedCellDtoReasonEnumValues;
  static AlumniOutcomesDisclosedCellDtoReasonEnum valueOf(String name) =>
      _$alumniOutcomesDisclosedCellDtoReasonEnumValueOf(name);
}
