//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_cohort_section_link_dto.g.dart';

/// DraftCohortSectionLinkDto
///
/// Properties:
/// * [intentId] - Client intent
/// * [cohortVersionId] - Cohort version of the school
/// * [classSectionId] - Class section of the school, in the cohort version’s year
@BuiltValue()
abstract class DraftCohortSectionLinkDto
    implements
        Built<DraftCohortSectionLinkDto, DraftCohortSectionLinkDtoBuilder> {
  /// Client intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Cohort version of the school
  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  /// Class section of the school, in the cohort version’s year
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  DraftCohortSectionLinkDto._();

  factory DraftCohortSectionLinkDto(
          [void updates(DraftCohortSectionLinkDtoBuilder b)]) =
      _$DraftCohortSectionLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftCohortSectionLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftCohortSectionLinkDto> get serializer =>
      _$DraftCohortSectionLinkDtoSerializer();
}

class _$DraftCohortSectionLinkDtoSerializer
    implements PrimitiveSerializer<DraftCohortSectionLinkDto> {
  @override
  final Iterable<Type> types = const [
    DraftCohortSectionLinkDto,
    _$DraftCohortSectionLinkDto
  ];

  @override
  final String wireName = r'DraftCohortSectionLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftCohortSectionLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftCohortSectionLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DraftCohortSectionLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortVersionId = valueDes;
          break;
        case r'class_section_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classSectionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftCohortSectionLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftCohortSectionLinkDtoBuilder();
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
