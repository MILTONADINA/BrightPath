//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'preview_assessment_dto.g.dart';

/// PreviewAssessmentDto
///
/// Properties:
/// * [status]
/// * [score] - Source score, decimal string (required for ENTERED)
@BuiltValue()
abstract class PreviewAssessmentDto
    implements Built<PreviewAssessmentDto, PreviewAssessmentDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  PreviewAssessmentDtoStatusEnum get status;
  // enum statusEnum {  ENTERED,  BLANK,  ABSENT,  EXEMPT,  ACCOMMODATED,  NOT_ASSESSED,  };

  /// Source score, decimal string (required for ENTERED)
  @BuiltValueField(wireName: r'score')
  String? get score;

  PreviewAssessmentDto._();

  factory PreviewAssessmentDto([void updates(PreviewAssessmentDtoBuilder b)]) =
      _$PreviewAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PreviewAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PreviewAssessmentDto> get serializer =>
      _$PreviewAssessmentDtoSerializer();
}

class _$PreviewAssessmentDtoSerializer
    implements PrimitiveSerializer<PreviewAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    PreviewAssessmentDto,
    _$PreviewAssessmentDto,
  ];

  @override
  final String wireName = r'PreviewAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PreviewAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PreviewAssessmentDtoStatusEnum),
    );
    if (object.score != null) {
      yield r'score';
      yield serializers.serialize(
        object.score,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PreviewAssessmentDto object, {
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
    required PreviewAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PreviewAssessmentDtoStatusEnum,
                    ),
                  )
                  as PreviewAssessmentDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.score = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PreviewAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PreviewAssessmentDtoBuilder();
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

class PreviewAssessmentDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ENTERED')
  static const PreviewAssessmentDtoStatusEnum ENTERED =
      _$previewAssessmentDtoStatusEnum_ENTERED;
  @BuiltValueEnumConst(wireName: r'BLANK')
  static const PreviewAssessmentDtoStatusEnum BLANK =
      _$previewAssessmentDtoStatusEnum_BLANK;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const PreviewAssessmentDtoStatusEnum ABSENT =
      _$previewAssessmentDtoStatusEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'EXEMPT')
  static const PreviewAssessmentDtoStatusEnum EXEMPT =
      _$previewAssessmentDtoStatusEnum_EXEMPT;
  @BuiltValueEnumConst(wireName: r'ACCOMMODATED')
  static const PreviewAssessmentDtoStatusEnum ACCOMMODATED =
      _$previewAssessmentDtoStatusEnum_ACCOMMODATED;
  @BuiltValueEnumConst(wireName: r'NOT_ASSESSED')
  static const PreviewAssessmentDtoStatusEnum NOT_ASSESSED =
      _$previewAssessmentDtoStatusEnum_NOT_ASSESSED;

  static Serializer<PreviewAssessmentDtoStatusEnum> get serializer =>
      _$previewAssessmentDtoStatusEnumSerializer;

  const PreviewAssessmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PreviewAssessmentDtoStatusEnum> get values =>
      _$previewAssessmentDtoStatusEnumValues;
  static PreviewAssessmentDtoStatusEnum valueOf(String name) =>
      _$previewAssessmentDtoStatusEnumValueOf(name);
}
