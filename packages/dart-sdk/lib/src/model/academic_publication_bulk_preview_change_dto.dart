//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_bulk_preview_change_dto.g.dart';

/// AcademicPublicationBulkPreviewChangeDto
///
/// Properties:
/// * [learnerId]
/// * [baseVersion]
/// * [before] - Exact decimal of the current version; null when none exists
/// * [after] - Exact decimal after the change
@BuiltValue()
abstract class AcademicPublicationBulkPreviewChangeDto
    implements
        Built<
          AcademicPublicationBulkPreviewChangeDto,
          AcademicPublicationBulkPreviewChangeDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'base_version')
  int? get baseVersion;

  /// Exact decimal of the current version; null when none exists
  @BuiltValueField(wireName: r'before')
  String? get before;

  /// Exact decimal after the change
  @BuiltValueField(wireName: r'after')
  String get after;

  AcademicPublicationBulkPreviewChangeDto._();

  factory AcademicPublicationBulkPreviewChangeDto([
    void updates(AcademicPublicationBulkPreviewChangeDtoBuilder b),
  ]) = _$AcademicPublicationBulkPreviewChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationBulkPreviewChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationBulkPreviewChangeDto> get serializer =>
      _$AcademicPublicationBulkPreviewChangeDtoSerializer();
}

class _$AcademicPublicationBulkPreviewChangeDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationBulkPreviewChangeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationBulkPreviewChangeDto,
    _$AcademicPublicationBulkPreviewChangeDto,
  ];

  @override
  final String wireName = r'AcademicPublicationBulkPreviewChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationBulkPreviewChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield object.baseVersion == null
        ? null
        : serializers.serialize(
            object.baseVersion,
            specifiedType: const FullType.nullable(int),
          );
    yield r'before';
    yield object.before == null
        ? null
        : serializers.serialize(
            object.before,
            specifiedType: const FullType.nullable(String),
          );
    yield r'after';
    yield serializers.serialize(
      object.after,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationBulkPreviewChangeDto object, {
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
    required AcademicPublicationBulkPreviewChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'before':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.before = valueDes;
          break;
        case r'after':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.after = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationBulkPreviewChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationBulkPreviewChangeDtoBuilder();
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
