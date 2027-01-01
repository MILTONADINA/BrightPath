//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_taxonomy_draft_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_latest_taxonomy_draft_dto.g.dart';

/// InstitutionModelLatestTaxonomyDraftDto
///
/// Properties:
/// * [draft]
/// * [currentVersionNo] - The base a new draft states; 0 when none.
@BuiltValue()
abstract class InstitutionModelLatestTaxonomyDraftDto
    implements
        Built<InstitutionModelLatestTaxonomyDraftDto,
            InstitutionModelLatestTaxonomyDraftDtoBuilder> {
  @BuiltValueField(wireName: r'draft')
  InstitutionModelTaxonomyDraftResponseDto? get draft;

  /// The base a new draft states; 0 when none.
  @BuiltValueField(wireName: r'current_version_no')
  num get currentVersionNo;

  InstitutionModelLatestTaxonomyDraftDto._();

  factory InstitutionModelLatestTaxonomyDraftDto(
          [void updates(InstitutionModelLatestTaxonomyDraftDtoBuilder b)]) =
      _$InstitutionModelLatestTaxonomyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelLatestTaxonomyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelLatestTaxonomyDraftDto> get serializer =>
      _$InstitutionModelLatestTaxonomyDraftDtoSerializer();
}

class _$InstitutionModelLatestTaxonomyDraftDtoSerializer
    implements PrimitiveSerializer<InstitutionModelLatestTaxonomyDraftDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelLatestTaxonomyDraftDto,
    _$InstitutionModelLatestTaxonomyDraftDto
  ];

  @override
  final String wireName = r'InstitutionModelLatestTaxonomyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelLatestTaxonomyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draft';
    yield object.draft == null
        ? null
        : serializers.serialize(
            object.draft,
            specifiedType: const FullType.nullable(
                InstitutionModelTaxonomyDraftResponseDto),
          );
    yield r'current_version_no';
    yield serializers.serialize(
      object.currentVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelLatestTaxonomyDraftDto object, {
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
    required InstitutionModelLatestTaxonomyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draft':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                InstitutionModelTaxonomyDraftResponseDto),
          ) as InstitutionModelTaxonomyDraftResponseDto?;
          if (valueDes == null) continue;
          result.draft.replace(valueDes);
          break;
        case r'current_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.currentVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelLatestTaxonomyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelLatestTaxonomyDraftDtoBuilder();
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
