//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'resolve_employment_appeal_dto.g.dart';

/// ResolveEmploymentAppealDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same resolution
/// * [outcome]
@BuiltValue()
abstract class ResolveEmploymentAppealDto
    implements
        Built<ResolveEmploymentAppealDto, ResolveEmploymentAppealDtoBuilder> {
  /// Client-generated intent id; a replay returns the same resolution
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  ResolveEmploymentAppealDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  dismissed,  };

  ResolveEmploymentAppealDto._();

  factory ResolveEmploymentAppealDto([
    void updates(ResolveEmploymentAppealDtoBuilder b),
  ]) = _$ResolveEmploymentAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResolveEmploymentAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResolveEmploymentAppealDto> get serializer =>
      _$ResolveEmploymentAppealDtoSerializer();
}

class _$ResolveEmploymentAppealDtoSerializer
    implements PrimitiveSerializer<ResolveEmploymentAppealDto> {
  @override
  final Iterable<Type> types = const [
    ResolveEmploymentAppealDto,
    _$ResolveEmploymentAppealDto,
  ];

  @override
  final String wireName = r'ResolveEmploymentAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResolveEmploymentAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ResolveEmploymentAppealDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResolveEmploymentAppealDto object, {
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
    required ResolveEmploymentAppealDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResolveEmploymentAppealDtoOutcomeEnum,
                    ),
                  )
                  as ResolveEmploymentAppealDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResolveEmploymentAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResolveEmploymentAppealDtoBuilder();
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

class ResolveEmploymentAppealDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const ResolveEmploymentAppealDtoOutcomeEnum upheld =
      _$resolveEmploymentAppealDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'dismissed')
  static const ResolveEmploymentAppealDtoOutcomeEnum dismissed =
      _$resolveEmploymentAppealDtoOutcomeEnum_dismissed;

  static Serializer<ResolveEmploymentAppealDtoOutcomeEnum> get serializer =>
      _$resolveEmploymentAppealDtoOutcomeEnumSerializer;

  const ResolveEmploymentAppealDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ResolveEmploymentAppealDtoOutcomeEnum> get values =>
      _$resolveEmploymentAppealDtoOutcomeEnumValues;
  static ResolveEmploymentAppealDtoOutcomeEnum valueOf(String name) =>
      _$resolveEmploymentAppealDtoOutcomeEnumValueOf(name);
}
