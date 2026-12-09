//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_directory_transition_response_dto.g.dart';

/// AlumniProfileConsentDirectoryTransitionResponseDto
///
/// Properties:
/// * [id]
/// * [alumniId]
/// * [version]
/// * [state]
/// * [grantVersion]
/// * [actorKind]
/// * [actorId]
/// * [authority]
/// * [effectiveAt]
@BuiltValue()
abstract class AlumniProfileConsentDirectoryTransitionResponseDto
    implements
        Built<
          AlumniProfileConsentDirectoryTransitionResponseDto,
          AlumniProfileConsentDirectoryTransitionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum get state;
  // enum stateEnum {  ELIGIBLE,  PUBLISHED,  SUSPENDED,  WITHDRAWN,  CORRECTED,  };

  @BuiltValueField(wireName: r'grant_version')
  num? get grantVersion;

  @BuiltValueField(wireName: r'actor_kind')
  AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum get actorKind;
  // enum actorKindEnum {  SUBJECT,  STAFF,  };

  @BuiltValueField(wireName: r'actor_id')
  String? get actorId;

  @BuiltValueField(wireName: r'authority')
  String get authority;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  AlumniProfileConsentDirectoryTransitionResponseDto._();

  factory AlumniProfileConsentDirectoryTransitionResponseDto([
    void updates(AlumniProfileConsentDirectoryTransitionResponseDtoBuilder b),
  ]) = _$AlumniProfileConsentDirectoryTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniProfileConsentDirectoryTransitionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentDirectoryTransitionResponseDto>
  get serializer =>
      _$AlumniProfileConsentDirectoryTransitionResponseDtoSerializer();
}

class _$AlumniProfileConsentDirectoryTransitionResponseDtoSerializer
    implements
        PrimitiveSerializer<
          AlumniProfileConsentDirectoryTransitionResponseDto
        > {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentDirectoryTransitionResponseDto,
    _$AlumniProfileConsentDirectoryTransitionResponseDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentDirectoryTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentDirectoryTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum,
      ),
    );
    yield r'grant_version';
    yield object.grantVersion == null
        ? null
        : serializers.serialize(
            object.grantVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'actor_kind';
    yield serializers.serialize(
      object.actorKind,
      specifiedType: const FullType(
        AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum,
      ),
    );
    yield r'actor_id';
    yield object.actorId == null
        ? null
        : serializers.serialize(
            object.actorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'authority';
    yield serializers.serialize(
      object.authority,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentDirectoryTransitionResponseDto object, {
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
    required AlumniProfileConsentDirectoryTransitionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum,
                    ),
                  )
                  as AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'grant_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.grantVersion = valueDes;
          break;
        case r'actor_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum,
                    ),
                  )
                  as AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum;
          result.actorKind = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.actorId = valueDes;
          break;
        case r'authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authority = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentDirectoryTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentDirectoryTransitionResponseDtoBuilder();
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

class AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ELIGIBLE')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum
  ELIGIBLE =
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnum_ELIGIBLE;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum
  PUBLISHED =
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnum_PUBLISHED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum
  SUSPENDED =
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum
  WITHDRAWN =
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum
  CORRECTED =
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnum_CORRECTED;

  static Serializer<AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum>
  get serializer =>
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnumSerializer;

  const AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum>
  get values =>
      _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnumValues;
  static AlumniProfileConsentDirectoryTransitionResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniProfileConsentDirectoryTransitionResponseDtoStateEnumValueOf(
    name,
  );
}

class AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBJECT')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum
  SUBJECT =
      _$alumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum_SUBJECT;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum
  STAFF =
      _$alumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum_STAFF;

  static Serializer<
    AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum
  >
  get serializer =>
      _$alumniProfileConsentDirectoryTransitionResponseDtoActorKindEnumSerializer;

  const AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum
  >
  get values =>
      _$alumniProfileConsentDirectoryTransitionResponseDtoActorKindEnumValues;
  static AlumniProfileConsentDirectoryTransitionResponseDtoActorKindEnum
  valueOf(String name) =>
      _$alumniProfileConsentDirectoryTransitionResponseDtoActorKindEnumValueOf(
        name,
      );
}
