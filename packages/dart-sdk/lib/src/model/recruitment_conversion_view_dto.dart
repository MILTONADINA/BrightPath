//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_conversion_side_effects_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_conversion_view_dto.g.dart';

/// RecruitmentConversionViewDto
///
/// Properties:
/// * [offerId]
/// * [state]
/// * [employmentId]
/// * [sideEffects] - Conversion grants no access and creates no person, payee or account.
@BuiltValue()
abstract class RecruitmentConversionViewDto
    implements
        Built<
          RecruitmentConversionViewDto,
          RecruitmentConversionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'state')
  RecruitmentConversionViewDtoStateEnum get state;
  // enum stateEnum {  completed,  abandoned,  };

  @BuiltValueField(wireName: r'employment_id')
  String? get employmentId;

  /// Conversion grants no access and creates no person, payee or account.
  @BuiltValueField(wireName: r'side_effects')
  RecruitmentConversionSideEffectsDto get sideEffects;

  RecruitmentConversionViewDto._();

  factory RecruitmentConversionViewDto([
    void updates(RecruitmentConversionViewDtoBuilder b),
  ]) = _$RecruitmentConversionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentConversionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentConversionViewDto> get serializer =>
      _$RecruitmentConversionViewDtoSerializer();
}

class _$RecruitmentConversionViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentConversionViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentConversionViewDto,
    _$RecruitmentConversionViewDto,
  ];

  @override
  final String wireName = r'RecruitmentConversionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentConversionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RecruitmentConversionViewDtoStateEnum),
    );
    yield r'employment_id';
    yield object.employmentId == null
        ? null
        : serializers.serialize(
            object.employmentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'side_effects';
    yield serializers.serialize(
      object.sideEffects,
      specifiedType: const FullType(RecruitmentConversionSideEffectsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentConversionViewDto object, {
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
    required RecruitmentConversionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentConversionViewDtoStateEnum,
                    ),
                  )
                  as RecruitmentConversionViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'employment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.employmentId = valueDes;
          break;
        case r'side_effects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentConversionSideEffectsDto,
                    ),
                  )
                  as RecruitmentConversionSideEffectsDto;
          result.sideEffects.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentConversionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentConversionViewDtoBuilder();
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

class RecruitmentConversionViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const RecruitmentConversionViewDtoStateEnum completed =
      _$recruitmentConversionViewDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'abandoned')
  static const RecruitmentConversionViewDtoStateEnum abandoned =
      _$recruitmentConversionViewDtoStateEnum_abandoned;

  static Serializer<RecruitmentConversionViewDtoStateEnum> get serializer =>
      _$recruitmentConversionViewDtoStateEnumSerializer;

  const RecruitmentConversionViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<RecruitmentConversionViewDtoStateEnum> get values =>
      _$recruitmentConversionViewDtoStateEnumValues;
  static RecruitmentConversionViewDtoStateEnum valueOf(String name) =>
      _$recruitmentConversionViewDtoStateEnumValueOf(name);
}
