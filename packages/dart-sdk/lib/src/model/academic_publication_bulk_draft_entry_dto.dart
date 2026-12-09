//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_bulk_draft_entry_dto.g.dart';

/// AcademicPublicationBulkDraftEntryDto
///
/// Properties:
/// * [learnerId]
/// * [value] - null leaves the learner unchanged
@BuiltValue()
abstract class AcademicPublicationBulkDraftEntryDto
    implements
        Built<
          AcademicPublicationBulkDraftEntryDto,
          AcademicPublicationBulkDraftEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// null leaves the learner unchanged
  @BuiltValueField(wireName: r'value')
  String? get value;

  AcademicPublicationBulkDraftEntryDto._();

  factory AcademicPublicationBulkDraftEntryDto([
    void updates(AcademicPublicationBulkDraftEntryDtoBuilder b),
  ]) = _$AcademicPublicationBulkDraftEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationBulkDraftEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationBulkDraftEntryDto> get serializer =>
      _$AcademicPublicationBulkDraftEntryDtoSerializer();
}

class _$AcademicPublicationBulkDraftEntryDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationBulkDraftEntryDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationBulkDraftEntryDto,
    _$AcademicPublicationBulkDraftEntryDto,
  ];

  @override
  final String wireName = r'AcademicPublicationBulkDraftEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationBulkDraftEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield object.value == null
        ? null
        : serializers.serialize(
            object.value,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationBulkDraftEntryDto object, {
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
    required AcademicPublicationBulkDraftEntryDtoBuilder result,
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
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationBulkDraftEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationBulkDraftEntryDtoBuilder();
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
