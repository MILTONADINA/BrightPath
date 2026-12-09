//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_manifest_summary_dto.g.dart';

/// SurfaceContractsReleaseManifestSummaryDto
///
/// Properties:
/// * [environment]
/// * [treeHash] - Git tree hash
/// * [catalogueDigest]
/// * [manifestDigest]
/// * [signatureState] - No key registry exists while ADR-007 is Proposed
/// * [admission]
@BuiltValue()
abstract class SurfaceContractsReleaseManifestSummaryDto
    implements
        Built<
          SurfaceContractsReleaseManifestSummaryDto,
          SurfaceContractsReleaseManifestSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'environment')
  String get environment;

  /// Git tree hash
  @BuiltValueField(wireName: r'treeHash')
  String get treeHash;

  @BuiltValueField(wireName: r'catalogueDigest')
  String get catalogueDigest;

  @BuiltValueField(wireName: r'manifestDigest')
  String get manifestDigest;

  /// No key registry exists while ADR-007 is Proposed
  @BuiltValueField(wireName: r'signatureState')
  SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum
  get signatureState;
  // enum signatureStateEnum {  unverified,  };

  @BuiltValueField(wireName: r'admission')
  SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum get admission;
  // enum admissionEnum {  not_admitted,  };

  SurfaceContractsReleaseManifestSummaryDto._();

  factory SurfaceContractsReleaseManifestSummaryDto([
    void updates(SurfaceContractsReleaseManifestSummaryDtoBuilder b),
  ]) = _$SurfaceContractsReleaseManifestSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseManifestSummaryDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseManifestSummaryDto> get serializer =>
      _$SurfaceContractsReleaseManifestSummaryDtoSerializer();
}

class _$SurfaceContractsReleaseManifestSummaryDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseManifestSummaryDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseManifestSummaryDto,
    _$SurfaceContractsReleaseManifestSummaryDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseManifestSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseManifestSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'treeHash';
    yield serializers.serialize(
      object.treeHash,
      specifiedType: const FullType(String),
    );
    yield r'catalogueDigest';
    yield serializers.serialize(
      object.catalogueDigest,
      specifiedType: const FullType(String),
    );
    yield r'manifestDigest';
    yield serializers.serialize(
      object.manifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'signatureState';
    yield serializers.serialize(
      object.signatureState,
      specifiedType: const FullType(
        SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum,
      ),
    );
    yield r'admission';
    yield serializers.serialize(
      object.admission,
      specifiedType: const FullType(
        SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseManifestSummaryDto object, {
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
    required SurfaceContractsReleaseManifestSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'treeHash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.treeHash = valueDes;
          break;
        case r'catalogueDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueDigest = valueDes;
          break;
        case r'manifestDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
          break;
        case r'signatureState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum,
                    ),
                  )
                  as SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum;
          result.signatureState = valueDes;
          break;
        case r'admission':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum,
                    ),
                  )
                  as SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum;
          result.admission = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseManifestSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseManifestSummaryDtoBuilder();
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

class SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum
    extends EnumClass {
  /// No key registry exists while ADR-007 is Proposed
  @BuiltValueEnumConst(wireName: r'unverified')
  static const SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum
  unverified =
      _$surfaceContractsReleaseManifestSummaryDtoSignatureStateEnum_unverified;

  static Serializer<SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum>
  get serializer =>
      _$surfaceContractsReleaseManifestSummaryDtoSignatureStateEnumSerializer;

  const SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum>
  get values =>
      _$surfaceContractsReleaseManifestSummaryDtoSignatureStateEnumValues;
  static SurfaceContractsReleaseManifestSummaryDtoSignatureStateEnum valueOf(
    String name,
  ) => _$surfaceContractsReleaseManifestSummaryDtoSignatureStateEnumValueOf(
    name,
  );
}

class SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_admitted')
  static const SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum
  notAdmitted =
      _$surfaceContractsReleaseManifestSummaryDtoAdmissionEnum_notAdmitted;

  static Serializer<SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum>
  get serializer =>
      _$surfaceContractsReleaseManifestSummaryDtoAdmissionEnumSerializer;

  const SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum._(String name)
    : super(name);

  static BuiltSet<SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum>
  get values => _$surfaceContractsReleaseManifestSummaryDtoAdmissionEnumValues;
  static SurfaceContractsReleaseManifestSummaryDtoAdmissionEnum valueOf(
    String name,
  ) => _$surfaceContractsReleaseManifestSummaryDtoAdmissionEnumValueOf(name);
}
