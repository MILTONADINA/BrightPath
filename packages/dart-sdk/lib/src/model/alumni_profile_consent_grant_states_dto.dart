//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_profile_consent_directory_status_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_profile_consent_purpose_grant_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_grant_states_dto.g.dart';

/// AlumniProfileConsentGrantStatesDto
///
/// Properties:
/// * [alumniId]
/// * [grants]
/// * [directory]
@BuiltValue()
abstract class AlumniProfileConsentGrantStatesDto
    implements
        Built<
          AlumniProfileConsentGrantStatesDto,
          AlumniProfileConsentGrantStatesDtoBuilder
        > {
  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'grants')
  BuiltList<AlumniProfileConsentPurposeGrantResponseDto> get grants;

  @BuiltValueField(wireName: r'directory')
  AlumniProfileConsentDirectoryStatusDto get directory;

  AlumniProfileConsentGrantStatesDto._();

  factory AlumniProfileConsentGrantStatesDto([
    void updates(AlumniProfileConsentGrantStatesDtoBuilder b),
  ]) = _$AlumniProfileConsentGrantStatesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentGrantStatesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentGrantStatesDto> get serializer =>
      _$AlumniProfileConsentGrantStatesDtoSerializer();
}

class _$AlumniProfileConsentGrantStatesDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentGrantStatesDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentGrantStatesDto,
    _$AlumniProfileConsentGrantStatesDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentGrantStatesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentGrantStatesDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentGrantStatesDto object, {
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
    required AlumniProfileConsentGrantStatesDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentGrantStatesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentGrantStatesDtoBuilder();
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
