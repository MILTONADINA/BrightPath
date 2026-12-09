//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_media_draft_dto.g.dart';

/// AlumniEventOpsMediaDraftDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [objectRef] - Reference to the media object (file grants are a separate contract)
/// * [fields] - Approved media fields to disclose
/// * [audience] - Approved audience code
/// * [subjectParticipantIds] - Identifiable participants (registrations)
@BuiltValue()
abstract class AlumniEventOpsMediaDraftDto
    implements
        Built<AlumniEventOpsMediaDraftDto, AlumniEventOpsMediaDraftDtoBuilder> {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Reference to the media object (file grants are a separate contract)
  @BuiltValueField(wireName: r'object_ref')
  String get objectRef;

  /// Approved media fields to disclose
  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  /// Approved audience code
  @BuiltValueField(wireName: r'audience')
  String get audience;

  /// Identifiable participants (registrations)
  @BuiltValueField(wireName: r'subject_participant_ids')
  BuiltList<String> get subjectParticipantIds;

  AlumniEventOpsMediaDraftDto._();

  factory AlumniEventOpsMediaDraftDto([
    void updates(AlumniEventOpsMediaDraftDtoBuilder b),
  ]) = _$AlumniEventOpsMediaDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsMediaDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsMediaDraftDto> get serializer =>
      _$AlumniEventOpsMediaDraftDtoSerializer();
}

class _$AlumniEventOpsMediaDraftDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsMediaDraftDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsMediaDraftDto,
    _$AlumniEventOpsMediaDraftDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsMediaDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsMediaDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'object_ref';
    yield serializers.serialize(
      object.objectRef,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'subject_participant_ids';
    yield serializers.serialize(
      object.subjectParticipantIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsMediaDraftDto object, {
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
    required AlumniEventOpsMediaDraftDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'object_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectRef = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'subject_participant_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.subjectParticipantIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsMediaDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsMediaDraftDtoBuilder();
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
