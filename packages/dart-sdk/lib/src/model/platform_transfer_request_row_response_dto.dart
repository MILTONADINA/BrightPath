//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_transfer_request_principal_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_transfer_request_row_response_dto.g.dart';

/// PlatformTransferRequestRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId] - Tenant that owns the request; the review route requires it back so the lookup is predicated on { id, tenant_id }
/// * [tenantName]
/// * [fromPrincipalId]
/// * [toPrincipalId]
/// * [fromPrincipal]
/// * [toPrincipal]
/// * [reason]
/// * [effectiveDate]
/// * [status]
/// * [approvedBy]
/// * [approvedAt]
/// * [createdAt]
@BuiltValue()
abstract class PlatformTransferRequestRowResponseDto
    implements
        Built<
          PlatformTransferRequestRowResponseDto,
          PlatformTransferRequestRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Tenant that owns the request; the review route requires it back so the lookup is predicated on { id, tenant_id }
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String get tenantName;

  @BuiltValueField(wireName: r'from_principal_id')
  String get fromPrincipalId;

  @BuiltValueField(wireName: r'to_principal_id')
  String get toPrincipalId;

  @BuiltValueField(wireName: r'from_principal')
  PlatformTransferRequestPrincipalResponseDto get fromPrincipal;

  @BuiltValueField(wireName: r'to_principal')
  PlatformTransferRequestPrincipalResponseDto get toPrincipal;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effective_date')
  DateTime get effectiveDate;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  PlatformTransferRequestRowResponseDto._();

  factory PlatformTransferRequestRowResponseDto([
    void updates(PlatformTransferRequestRowResponseDtoBuilder b),
  ]) = _$PlatformTransferRequestRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformTransferRequestRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformTransferRequestRowResponseDto> get serializer =>
      _$PlatformTransferRequestRowResponseDtoSerializer();
}

class _$PlatformTransferRequestRowResponseDtoSerializer
    implements PrimitiveSerializer<PlatformTransferRequestRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformTransferRequestRowResponseDto,
    _$PlatformTransferRequestRowResponseDto,
  ];

  @override
  final String wireName = r'PlatformTransferRequestRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformTransferRequestRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_name';
    yield serializers.serialize(
      object.tenantName,
      specifiedType: const FullType(String),
    );
    yield r'from_principal_id';
    yield serializers.serialize(
      object.fromPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'to_principal_id';
    yield serializers.serialize(
      object.toPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'from_principal';
    yield serializers.serialize(
      object.fromPrincipal,
      specifiedType: const FullType(
        PlatformTransferRequestPrincipalResponseDto,
      ),
    );
    yield r'to_principal';
    yield serializers.serialize(
      object.toPrincipal,
      specifiedType: const FullType(
        PlatformTransferRequestPrincipalResponseDto,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformTransferRequestRowResponseDto object, {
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
    required PlatformTransferRequestRowResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantName = valueDes;
          break;
        case r'from_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromPrincipalId = valueDes;
          break;
        case r'to_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toPrincipalId = valueDes;
          break;
        case r'from_principal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformTransferRequestPrincipalResponseDto,
                    ),
                  )
                  as PlatformTransferRequestPrincipalResponseDto;
          result.fromPrincipal.replace(valueDes);
          break;
        case r'to_principal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformTransferRequestPrincipalResponseDto,
                    ),
                  )
                  as PlatformTransferRequestPrincipalResponseDto;
          result.toPrincipal.replace(valueDes);
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'effective_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformTransferRequestRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformTransferRequestRowResponseDtoBuilder();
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
