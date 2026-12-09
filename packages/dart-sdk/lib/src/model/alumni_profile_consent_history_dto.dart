//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_profile_consent_identity_version_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_history_dto.g.dart';

/// AlumniProfileConsentHistoryDto
///
/// Properties:
/// * [identity]
/// * [awards]
/// * [contacts]
/// * [visibility]
/// * [purposeGrants]
/// * [directory]
/// * [freeText]
/// * [externalProfiles]
@BuiltValue()
abstract class AlumniProfileConsentHistoryDto
    implements
        Built<
          AlumniProfileConsentHistoryDto,
          AlumniProfileConsentHistoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'identity')
  AlumniProfileConsentIdentityVersionDto get identity;

  @BuiltValueField(wireName: r'awards')
  BuiltList<JsonObject> get awards;

  @BuiltValueField(wireName: r'contacts')
  BuiltList<JsonObject> get contacts;

  @BuiltValueField(wireName: r'visibility')
  BuiltList<JsonObject> get visibility;

  @BuiltValueField(wireName: r'purpose_grants')
  BuiltList<JsonObject> get purposeGrants;

  @BuiltValueField(wireName: r'directory')
  BuiltList<JsonObject> get directory;

  @BuiltValueField(wireName: r'free_text')
  BuiltList<JsonObject> get freeText;

  @BuiltValueField(wireName: r'external_profiles')
  BuiltList<JsonObject> get externalProfiles;

  AlumniProfileConsentHistoryDto._();

  factory AlumniProfileConsentHistoryDto([
    void updates(AlumniProfileConsentHistoryDtoBuilder b),
  ]) = _$AlumniProfileConsentHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentHistoryDto> get serializer =>
      _$AlumniProfileConsentHistoryDtoSerializer();
}

class _$AlumniProfileConsentHistoryDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentHistoryDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentHistoryDto,
    _$AlumniProfileConsentHistoryDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'identity';
    yield serializers.serialize(
      object.identity,
      specifiedType: const FullType(AlumniProfileConsentIdentityVersionDto),
    );
    yield r'awards';
    yield serializers.serialize(
      object.awards,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'contacts';
    yield serializers.serialize(
      object.contacts,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'visibility';
    yield serializers.serialize(
      object.visibility,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'purpose_grants';
    yield serializers.serialize(
      object.purposeGrants,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'directory';
    yield serializers.serialize(
      object.directory,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'free_text';
    yield serializers.serialize(
      object.freeText,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'external_profiles';
    yield serializers.serialize(
      object.externalProfiles,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentHistoryDto object, {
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
    required AlumniProfileConsentHistoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'identity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentIdentityVersionDto,
                    ),
                  )
                  as AlumniProfileConsentIdentityVersionDto;
          result.identity.replace(valueDes);
          break;
        case r'awards':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.awards.replace(valueDes);
          break;
        case r'contacts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.contacts.replace(valueDes);
          break;
        case r'visibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.visibility.replace(valueDes);
          break;
        case r'purpose_grants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.purposeGrants.replace(valueDes);
          break;
        case r'directory':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.directory.replace(valueDes);
          break;
        case r'free_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.freeText.replace(valueDes);
          break;
        case r'external_profiles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.externalProfiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentHistoryDtoBuilder();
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
