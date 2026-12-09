//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/surface_contracts_release_manifest_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/surface_contracts_release_error_dto.dart';
import 'package:brightpath_api/src/model/surface_contracts_release_member_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_readiness_response_dto.g.dart';

/// SurfaceContractsReleaseReadinessResponseDto
///
/// Properties:
/// * [state]
/// * [message]
/// * [releaseAuthority] - Release authority stays down while ADR-007 is unaccepted
/// * [manifest]
/// * [members]
/// * [error]
@BuiltValue()
abstract class SurfaceContractsReleaseReadinessResponseDto
    implements
        Built<
          SurfaceContractsReleaseReadinessResponseDto,
          SurfaceContractsReleaseReadinessResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  SurfaceContractsReleaseReadinessResponseDtoStateEnum get state;
  // enum stateEnum {  empty,  error,  ready,  };

  @BuiltValueField(wireName: r'message')
  String get message;

  /// Release authority stays down while ADR-007 is unaccepted
  @BuiltValueField(wireName: r'releaseAuthority')
  SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum
  get releaseAuthority;
  // enum releaseAuthorityEnum {  down,  };

  @BuiltValueField(wireName: r'manifest')
  SurfaceContractsReleaseManifestSummaryDto? get manifest;

  @BuiltValueField(wireName: r'members')
  BuiltList<SurfaceContractsReleaseMemberDto> get members;

  @BuiltValueField(wireName: r'error')
  SurfaceContractsReleaseErrorDto? get error;

  SurfaceContractsReleaseReadinessResponseDto._();

  factory SurfaceContractsReleaseReadinessResponseDto([
    void updates(SurfaceContractsReleaseReadinessResponseDtoBuilder b),
  ]) = _$SurfaceContractsReleaseReadinessResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseReadinessResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseReadinessResponseDto>
  get serializer => _$SurfaceContractsReleaseReadinessResponseDtoSerializer();
}

class _$SurfaceContractsReleaseReadinessResponseDtoSerializer
    implements
        PrimitiveSerializer<SurfaceContractsReleaseReadinessResponseDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseReadinessResponseDto,
    _$SurfaceContractsReleaseReadinessResponseDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseReadinessResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseReadinessResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        SurfaceContractsReleaseReadinessResponseDtoStateEnum,
      ),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'releaseAuthority';
    yield serializers.serialize(
      object.releaseAuthority,
      specifiedType: const FullType(
        SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum,
      ),
    );
    yield r'manifest';
    yield object.manifest == null
        ? null
        : serializers.serialize(
            object.manifest,
            specifiedType: const FullType.nullable(
              SurfaceContractsReleaseManifestSummaryDto,
            ),
          );
    yield r'members';
    yield serializers.serialize(
      object.members,
      specifiedType: const FullType(BuiltList, [
        FullType(SurfaceContractsReleaseMemberDto),
      ]),
    );
    yield r'error';
    yield object.error == null
        ? null
        : serializers.serialize(
            object.error,
            specifiedType: const FullType.nullable(
              SurfaceContractsReleaseErrorDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseReadinessResponseDto object, {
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
    required SurfaceContractsReleaseReadinessResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseReadinessResponseDtoStateEnum,
                    ),
                  )
                  as SurfaceContractsReleaseReadinessResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'releaseAuthority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum,
                    ),
                  )
                  as SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum;
          result.releaseAuthority = valueDes;
          break;
        case r'manifest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SurfaceContractsReleaseManifestSummaryDto,
                    ),
                  )
                  as SurfaceContractsReleaseManifestSummaryDto?;
          if (valueDes == null) continue;
          result.manifest.replace(valueDes);
          break;
        case r'members':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SurfaceContractsReleaseMemberDto),
                    ]),
                  )
                  as BuiltList<SurfaceContractsReleaseMemberDto>;
          result.members.replace(valueDes);
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SurfaceContractsReleaseErrorDto,
                    ),
                  )
                  as SurfaceContractsReleaseErrorDto?;
          if (valueDes == null) continue;
          result.error.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseReadinessResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseReadinessResponseDtoBuilder();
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

class SurfaceContractsReleaseReadinessResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'empty')
  static const SurfaceContractsReleaseReadinessResponseDtoStateEnum empty =
      _$surfaceContractsReleaseReadinessResponseDtoStateEnum_empty;
  @BuiltValueEnumConst(wireName: r'error')
  static const SurfaceContractsReleaseReadinessResponseDtoStateEnum error =
      _$surfaceContractsReleaseReadinessResponseDtoStateEnum_error;
  @BuiltValueEnumConst(wireName: r'ready')
  static const SurfaceContractsReleaseReadinessResponseDtoStateEnum ready =
      _$surfaceContractsReleaseReadinessResponseDtoStateEnum_ready;

  static Serializer<SurfaceContractsReleaseReadinessResponseDtoStateEnum>
  get serializer =>
      _$surfaceContractsReleaseReadinessResponseDtoStateEnumSerializer;

  const SurfaceContractsReleaseReadinessResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<SurfaceContractsReleaseReadinessResponseDtoStateEnum>
  get values => _$surfaceContractsReleaseReadinessResponseDtoStateEnumValues;
  static SurfaceContractsReleaseReadinessResponseDtoStateEnum valueOf(
    String name,
  ) => _$surfaceContractsReleaseReadinessResponseDtoStateEnumValueOf(name);
}

class SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum
    extends EnumClass {
  /// Release authority stays down while ADR-007 is unaccepted
  @BuiltValueEnumConst(wireName: r'down')
  static const SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum
  down = _$surfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum_down;

  static Serializer<
    SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum
  >
  get serializer =>
      _$surfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnumSerializer;

  const SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum
  >
  get values =>
      _$surfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnumValues;
  static SurfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnum
  valueOf(String name) =>
      _$surfaceContractsReleaseReadinessResponseDtoReleaseAuthorityEnumValueOf(
        name,
      );
}
