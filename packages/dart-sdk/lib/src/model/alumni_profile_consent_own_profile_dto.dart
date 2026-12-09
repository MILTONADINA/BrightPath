//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_profile_consent_award_projection_dto.dart';
import 'package:brightpath_api/src/model/alumni_profile_consent_directory_status_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_profile_consent_contact_state_dto.dart';
import 'package:brightpath_api/src/model/alumni_profile_consent_purpose_grant_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_own_profile_dto.g.dart';

/// AlumniProfileConsentOwnProfileDto
///
/// Properties:
/// * [alumniId]
/// * [grants]
/// * [directory]
/// * [contacts]
/// * [awards]
@BuiltValue()
abstract class AlumniProfileConsentOwnProfileDto
    implements
        Built<
          AlumniProfileConsentOwnProfileDto,
          AlumniProfileConsentOwnProfileDtoBuilder
        > {
  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'grants')
  BuiltList<AlumniProfileConsentPurposeGrantResponseDto> get grants;

  @BuiltValueField(wireName: r'directory')
  AlumniProfileConsentDirectoryStatusDto get directory;

  @BuiltValueField(wireName: r'contacts')
  BuiltList<AlumniProfileConsentContactStateDto> get contacts;

  @BuiltValueField(wireName: r'awards')
  BuiltList<AlumniProfileConsentAwardProjectionDto> get awards;

  AlumniProfileConsentOwnProfileDto._();

  factory AlumniProfileConsentOwnProfileDto([
    void updates(AlumniProfileConsentOwnProfileDtoBuilder b),
  ]) = _$AlumniProfileConsentOwnProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentOwnProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentOwnProfileDto> get serializer =>
      _$AlumniProfileConsentOwnProfileDtoSerializer();
}

class _$AlumniProfileConsentOwnProfileDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentOwnProfileDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentOwnProfileDto,
    _$AlumniProfileConsentOwnProfileDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentOwnProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentOwnProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'grants';
    yield serializers.serialize(
      object.grants,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniProfileConsentPurposeGrantResponseDto),
      ]),
    );
    yield r'directory';
    yield serializers.serialize(
      object.directory,
      specifiedType: const FullType(AlumniProfileConsentDirectoryStatusDto),
    );
    yield r'contacts';
    yield serializers.serialize(
      object.contacts,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniProfileConsentContactStateDto),
      ]),
    );
    yield r'awards';
    yield serializers.serialize(
      object.awards,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniProfileConsentAwardProjectionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentOwnProfileDto object, {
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
    required AlumniProfileConsentOwnProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'grants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniProfileConsentPurposeGrantResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniProfileConsentPurposeGrantResponseDto>;
          result.grants.replace(valueDes);
          break;
        case r'directory':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentDirectoryStatusDto,
                    ),
                  )
                  as AlumniProfileConsentDirectoryStatusDto;
          result.directory.replace(valueDes);
          break;
        case r'contacts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniProfileConsentContactStateDto),
                    ]),
                  )
                  as BuiltList<AlumniProfileConsentContactStateDto>;
          result.contacts.replace(valueDes);
          break;
        case r'awards':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniProfileConsentAwardProjectionDto),
                    ]),
                  )
                  as BuiltList<AlumniProfileConsentAwardProjectionDto>;
          result.awards.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentOwnProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentOwnProfileDtoBuilder();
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
