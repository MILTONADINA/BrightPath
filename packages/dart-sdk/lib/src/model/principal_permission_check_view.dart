//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_permission_check_view.g.dart';

/// PrincipalPermissionCheckView
///
/// Properties:
/// * [allowed]
/// * [operationId]
/// * [grantId] - Allowed only: the grant that allows the operation
/// * [organizationId] - Allowed only
/// * [effectiveFrom] - Allowed only
/// * [effectiveTo] - Allowed only
/// * [reason] - Denied only: the reason code (never a rank)
@BuiltValue()
abstract class PrincipalPermissionCheckView
    implements
        Built<
          PrincipalPermissionCheckView,
          PrincipalPermissionCheckViewBuilder
        > {
  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  @BuiltValueField(wireName: r'operationId')
  String get operationId;

  /// Allowed only: the grant that allows the operation
  @BuiltValueField(wireName: r'grantId')
  String? get grantId;

  /// Allowed only
  @BuiltValueField(wireName: r'organizationId')
  String? get organizationId;

  /// Allowed only
  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime? get effectiveFrom;

  /// Allowed only
  @BuiltValueField(wireName: r'effectiveTo')
  DateTime? get effectiveTo;

  /// Denied only: the reason code (never a rank)
  @BuiltValueField(wireName: r'reason')
  PrincipalPermissionCheckViewReasonEnum? get reason;
  // enum reasonEnum {  NO_IDENTITY,  METADATA_MISSING,  METADATA_INCOMPLETE,  PATH_NOT_DECLARED,  SCOPE_MISSING,  NO_GRANT,  GRANT_READ_INCOMPLETE,  PURPOSE_REQUIRED,  PURPOSE_FORBIDDEN,  MFA_REQUIRED,  RELATIONSHIP_REQUIRED,  DUTY_CONFLICT,  };

  PrincipalPermissionCheckView._();

  factory PrincipalPermissionCheckView([
    void updates(PrincipalPermissionCheckViewBuilder b),
  ]) = _$PrincipalPermissionCheckView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalPermissionCheckViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalPermissionCheckView> get serializer =>
      _$PrincipalPermissionCheckViewSerializer();
}

class _$PrincipalPermissionCheckViewSerializer
    implements PrimitiveSerializer<PrincipalPermissionCheckView> {
  @override
  final Iterable<Type> types = const [
    PrincipalPermissionCheckView,
    _$PrincipalPermissionCheckView,
  ];

  @override
  final String wireName = r'PrincipalPermissionCheckView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalPermissionCheckView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    yield r'operationId';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    if (object.grantId != null) {
      yield r'grantId';
      yield serializers.serialize(
        object.grantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.organizationId != null) {
      yield r'organizationId';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.effectiveFrom != null) {
      yield r'effectiveFrom';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effectiveTo';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(PrincipalPermissionCheckViewReasonEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalPermissionCheckView object, {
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
    required PrincipalPermissionCheckViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowed = valueDes;
          break;
        case r'operationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'grantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantId = valueDes;
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalPermissionCheckViewReasonEnum,
                    ),
                  )
                  as PrincipalPermissionCheckViewReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalPermissionCheckView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalPermissionCheckViewBuilder();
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

class PrincipalPermissionCheckViewReasonEnum extends EnumClass {
  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'NO_IDENTITY')
  static const PrincipalPermissionCheckViewReasonEnum NO_IDENTITY =
      _$principalPermissionCheckViewReasonEnum_NO_IDENTITY;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'METADATA_MISSING')
  static const PrincipalPermissionCheckViewReasonEnum METADATA_MISSING =
      _$principalPermissionCheckViewReasonEnum_METADATA_MISSING;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'METADATA_INCOMPLETE')
  static const PrincipalPermissionCheckViewReasonEnum METADATA_INCOMPLETE =
      _$principalPermissionCheckViewReasonEnum_METADATA_INCOMPLETE;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'PATH_NOT_DECLARED')
  static const PrincipalPermissionCheckViewReasonEnum PATH_NOT_DECLARED =
      _$principalPermissionCheckViewReasonEnum_PATH_NOT_DECLARED;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'SCOPE_MISSING')
  static const PrincipalPermissionCheckViewReasonEnum SCOPE_MISSING =
      _$principalPermissionCheckViewReasonEnum_SCOPE_MISSING;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'NO_GRANT')
  static const PrincipalPermissionCheckViewReasonEnum NO_GRANT =
      _$principalPermissionCheckViewReasonEnum_NO_GRANT;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'GRANT_READ_INCOMPLETE')
  static const PrincipalPermissionCheckViewReasonEnum GRANT_READ_INCOMPLETE =
      _$principalPermissionCheckViewReasonEnum_GRANT_READ_INCOMPLETE;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'PURPOSE_REQUIRED')
  static const PrincipalPermissionCheckViewReasonEnum PURPOSE_REQUIRED =
      _$principalPermissionCheckViewReasonEnum_PURPOSE_REQUIRED;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'PURPOSE_FORBIDDEN')
  static const PrincipalPermissionCheckViewReasonEnum PURPOSE_FORBIDDEN =
      _$principalPermissionCheckViewReasonEnum_PURPOSE_FORBIDDEN;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'MFA_REQUIRED')
  static const PrincipalPermissionCheckViewReasonEnum MFA_REQUIRED =
      _$principalPermissionCheckViewReasonEnum_MFA_REQUIRED;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'RELATIONSHIP_REQUIRED')
  static const PrincipalPermissionCheckViewReasonEnum RELATIONSHIP_REQUIRED =
      _$principalPermissionCheckViewReasonEnum_RELATIONSHIP_REQUIRED;

  /// Denied only: the reason code (never a rank)
  @BuiltValueEnumConst(wireName: r'DUTY_CONFLICT')
  static const PrincipalPermissionCheckViewReasonEnum DUTY_CONFLICT =
      _$principalPermissionCheckViewReasonEnum_DUTY_CONFLICT;

  static Serializer<PrincipalPermissionCheckViewReasonEnum> get serializer =>
      _$principalPermissionCheckViewReasonEnumSerializer;

  const PrincipalPermissionCheckViewReasonEnum._(String name) : super(name);

  static BuiltSet<PrincipalPermissionCheckViewReasonEnum> get values =>
      _$principalPermissionCheckViewReasonEnumValues;
  static PrincipalPermissionCheckViewReasonEnum valueOf(String name) =>
      _$principalPermissionCheckViewReasonEnumValueOf(name);
}
