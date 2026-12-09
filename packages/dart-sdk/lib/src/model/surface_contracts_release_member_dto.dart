//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/surface_contracts_release_provenance_dto.dart';
import 'package:brightpath_api/src/model/surface_contracts_release_compatibility_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_member_dto.g.dart';

/// SurfaceContractsReleaseMemberDto
///
/// Properties:
/// * [kind] - Artifact member kind
/// * [name]
/// * [mediaType]
/// * [digest]
/// * [provenance]
/// * [compatibility]
/// * [environment] - Target environment name declared by the manifest
/// * [status]
/// * [naReceipt] - Decision receipt for an absent surface
@BuiltValue()
abstract class SurfaceContractsReleaseMemberDto
    implements
        Built<
          SurfaceContractsReleaseMemberDto,
          SurfaceContractsReleaseMemberDtoBuilder
        > {
  /// Artifact member kind
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'mediaType')
  String? get mediaType;

  @BuiltValueField(wireName: r'digest')
  String? get digest;

  @BuiltValueField(wireName: r'provenance')
  SurfaceContractsReleaseProvenanceDto? get provenance;

  @BuiltValueField(wireName: r'compatibility')
  SurfaceContractsReleaseCompatibilityDto? get compatibility;

  /// Target environment name declared by the manifest
  @BuiltValueField(wireName: r'environment')
  String? get environment;

  @BuiltValueField(wireName: r'status')
  SurfaceContractsReleaseMemberDtoStatusEnum get status;
  // enum statusEnum {  declared,  not_applicable,  };

  /// Decision receipt for an absent surface
  @BuiltValueField(wireName: r'naReceipt')
  String? get naReceipt;

  SurfaceContractsReleaseMemberDto._();

  factory SurfaceContractsReleaseMemberDto([
    void updates(SurfaceContractsReleaseMemberDtoBuilder b),
  ]) = _$SurfaceContractsReleaseMemberDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseMemberDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseMemberDto> get serializer =>
      _$SurfaceContractsReleaseMemberDtoSerializer();
}

class _$SurfaceContractsReleaseMemberDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseMemberDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseMemberDto,
    _$SurfaceContractsReleaseMemberDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseMemberDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseMemberDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield object.name == null
        ? null
        : serializers.serialize(
            object.name,
            specifiedType: const FullType.nullable(String),
          );
    yield r'mediaType';
    yield object.mediaType == null
        ? null
        : serializers.serialize(
            object.mediaType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'digest';
    yield object.digest == null
        ? null
        : serializers.serialize(
            object.digest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'provenance';
    yield object.provenance == null
        ? null
        : serializers.serialize(
            object.provenance,
            specifiedType: const FullType.nullable(
              SurfaceContractsReleaseProvenanceDto,
            ),
          );
    yield r'compatibility';
    yield object.compatibility == null
        ? null
        : serializers.serialize(
            object.compatibility,
            specifiedType: const FullType.nullable(
              SurfaceContractsReleaseCompatibilityDto,
            ),
          );
    yield r'environment';
    yield object.environment == null
        ? null
        : serializers.serialize(
            object.environment,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SurfaceContractsReleaseMemberDtoStatusEnum),
    );
    yield r'naReceipt';
    yield object.naReceipt == null
        ? null
        : serializers.serialize(
            object.naReceipt,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseMemberDto object, {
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
    required SurfaceContractsReleaseMemberDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.name = valueDes;
          break;
        case r'mediaType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.mediaType = valueDes;
          break;
        case r'digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.digest = valueDes;
          break;
        case r'provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SurfaceContractsReleaseProvenanceDto,
                    ),
                  )
                  as SurfaceContractsReleaseProvenanceDto?;
          if (valueDes == null) continue;
          result.provenance.replace(valueDes);
          break;
        case r'compatibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SurfaceContractsReleaseCompatibilityDto,
                    ),
                  )
                  as SurfaceContractsReleaseCompatibilityDto?;
          if (valueDes == null) continue;
          result.compatibility.replace(valueDes);
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.environment = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseMemberDtoStatusEnum,
                    ),
                  )
                  as SurfaceContractsReleaseMemberDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'naReceipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.naReceipt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseMemberDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseMemberDtoBuilder();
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

class SurfaceContractsReleaseMemberDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'declared')
  static const SurfaceContractsReleaseMemberDtoStatusEnum declared =
      _$surfaceContractsReleaseMemberDtoStatusEnum_declared;
  @BuiltValueEnumConst(wireName: r'not_applicable')
  static const SurfaceContractsReleaseMemberDtoStatusEnum notApplicable =
      _$surfaceContractsReleaseMemberDtoStatusEnum_notApplicable;

  static Serializer<SurfaceContractsReleaseMemberDtoStatusEnum>
  get serializer => _$surfaceContractsReleaseMemberDtoStatusEnumSerializer;

  const SurfaceContractsReleaseMemberDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SurfaceContractsReleaseMemberDtoStatusEnum> get values =>
      _$surfaceContractsReleaseMemberDtoStatusEnumValues;
  static SurfaceContractsReleaseMemberDtoStatusEnum valueOf(String name) =>
      _$surfaceContractsReleaseMemberDtoStatusEnumValueOf(name);
}
