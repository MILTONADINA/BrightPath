//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_bulk_preview_change_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_bulk_preview_dto.g.dart';

/// AcademicPublicationBulkPreviewDto
///
/// Properties:
/// * [assessmentId]
/// * [changes]
/// * [previewDigest] - Digest the confirm must carry (effectDigest of changes)
@BuiltValue()
abstract class AcademicPublicationBulkPreviewDto
    implements
        Built<
          AcademicPublicationBulkPreviewDto,
          AcademicPublicationBulkPreviewDtoBuilder
        > {
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'changes')
  BuiltList<AcademicPublicationBulkPreviewChangeDto> get changes;

  /// Digest the confirm must carry (effectDigest of changes)
  @BuiltValueField(wireName: r'preview_digest')
  String get previewDigest;

  AcademicPublicationBulkPreviewDto._();

  factory AcademicPublicationBulkPreviewDto([
    void updates(AcademicPublicationBulkPreviewDtoBuilder b),
  ]) = _$AcademicPublicationBulkPreviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationBulkPreviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationBulkPreviewDto> get serializer =>
      _$AcademicPublicationBulkPreviewDtoSerializer();
}

class _$AcademicPublicationBulkPreviewDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationBulkPreviewDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationBulkPreviewDto,
    _$AcademicPublicationBulkPreviewDto,
  ];

  @override
  final String wireName = r'AcademicPublicationBulkPreviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationBulkPreviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'changes';
    yield serializers.serialize(
      object.changes,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationBulkPreviewChangeDto),
      ]),
    );
    yield r'preview_digest';
    yield serializers.serialize(
      object.previewDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationBulkPreviewDto object, {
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
    required AcademicPublicationBulkPreviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'changes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationBulkPreviewChangeDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationBulkPreviewChangeDto>;
          result.changes.replace(valueDes);
          break;
        case r'preview_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.previewDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationBulkPreviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationBulkPreviewDtoBuilder();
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
