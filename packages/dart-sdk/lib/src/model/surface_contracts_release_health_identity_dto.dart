//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_health_identity_dto.g.dart';

/// SurfaceContractsReleaseHealthIdentityDto
///
/// Properties:
/// * [artifactTreeHash]
/// * [catalogueDigest]
/// * [manifestDigest]
/// * [readiness]
/// * [releaseAuthority]
@BuiltValue()
abstract class SurfaceContractsReleaseHealthIdentityDto
    implements
        Built<
          SurfaceContractsReleaseHealthIdentityDto,
          SurfaceContractsReleaseHealthIdentityDtoBuilder
        > {
  @BuiltValueField(wireName: r'artifactTreeHash')
  String? get artifactTreeHash;

  @BuiltValueField(wireName: r'catalogueDigest')
  String? get catalogueDigest;

  @BuiltValueField(wireName: r'manifestDigest')
  String? get manifestDigest;

  @BuiltValueField(wireName: r'readiness')
  SurfaceContractsReleaseHealthIdentityDtoReadinessEnum get readiness;
  // enum readinessEnum {  empty,  error,  ready,  };

  @BuiltValueField(wireName: r'releaseAuthority')
  SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum
  get releaseAuthority;
  // enum releaseAuthorityEnum {  down,  };

  SurfaceContractsReleaseHealthIdentityDto._();

  factory SurfaceContractsReleaseHealthIdentityDto([
    void updates(SurfaceContractsReleaseHealthIdentityDtoBuilder b),
  ]) = _$SurfaceContractsReleaseHealthIdentityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseHealthIdentityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseHealthIdentityDto> get serializer =>
      _$SurfaceContractsReleaseHealthIdentityDtoSerializer();
}

class _$SurfaceContractsReleaseHealthIdentityDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseHealthIdentityDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseHealthIdentityDto,
    _$SurfaceContractsReleaseHealthIdentityDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseHealthIdentityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseHealthIdentityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'artifactTreeHash';
    yield object.artifactTreeHash == null
        ? null
        : serializers.serialize(
            object.artifactTreeHash,
            specifiedType: const FullType.nullable(String),
          );
    yield r'catalogueDigest';
    yield object.catalogueDigest == null
        ? null
        : serializers.serialize(
            object.catalogueDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'manifestDigest';
    yield object.manifestDigest == null
        ? null
        : serializers.serialize(
            object.manifestDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'readiness';
    yield serializers.serialize(
      object.readiness,
      specifiedType: const FullType(
        SurfaceContractsReleaseHealthIdentityDtoReadinessEnum,
      ),
    );
    yield r'releaseAuthority';
    yield serializers.serialize(
      object.releaseAuthority,
      specifiedType: const FullType(
        SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseHealthIdentityDto object, {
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
    required SurfaceContractsReleaseHealthIdentityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'artifactTreeHash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.artifactTreeHash = valueDes;
          break;
        case r'catalogueDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.catalogueDigest = valueDes;
          break;
        case r'manifestDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.manifestDigest = valueDes;
          break;
        case r'readiness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseHealthIdentityDtoReadinessEnum,
                    ),
                  )
                  as SurfaceContractsReleaseHealthIdentityDtoReadinessEnum;
          result.readiness = valueDes;
          break;
        case r'releaseAuthority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum,
                    ),
                  )
                  as SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum;
          result.releaseAuthority = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseHealthIdentityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseHealthIdentityDtoBuilder();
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

class SurfaceContractsReleaseHealthIdentityDtoReadinessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'empty')
  static const SurfaceContractsReleaseHealthIdentityDtoReadinessEnum empty =
      _$surfaceContractsReleaseHealthIdentityDtoReadinessEnum_empty;
  @BuiltValueEnumConst(wireName: r'error')
  static const SurfaceContractsReleaseHealthIdentityDtoReadinessEnum error =
      _$surfaceContractsReleaseHealthIdentityDtoReadinessEnum_error;
  @BuiltValueEnumConst(wireName: r'ready')
  static const SurfaceContractsReleaseHealthIdentityDtoReadinessEnum ready =
      _$surfaceContractsReleaseHealthIdentityDtoReadinessEnum_ready;

  static Serializer<SurfaceContractsReleaseHealthIdentityDtoReadinessEnum>
  get serializer =>
      _$surfaceContractsReleaseHealthIdentityDtoReadinessEnumSerializer;

  const SurfaceContractsReleaseHealthIdentityDtoReadinessEnum._(String name)
    : super(name);

  static BuiltSet<SurfaceContractsReleaseHealthIdentityDtoReadinessEnum>
  get values => _$surfaceContractsReleaseHealthIdentityDtoReadinessEnumValues;
  static SurfaceContractsReleaseHealthIdentityDtoReadinessEnum valueOf(
    String name,
  ) => _$surfaceContractsReleaseHealthIdentityDtoReadinessEnumValueOf(name);
}

class SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'down')
  static const SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum
  down = _$surfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum_down;

  static Serializer<
    SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum
  >
  get serializer =>
      _$surfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnumSerializer;

  const SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum._(
    String name,
  ) : super(name);

  static BuiltSet<SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum>
  get values =>
      _$surfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnumValues;
  static SurfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnum valueOf(
    String name,
  ) => _$surfaceContractsReleaseHealthIdentityDtoReleaseAuthorityEnumValueOf(
    name,
  );
}
