//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/delegation_permission_scope_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_delegation_dto.g.dart';

/// CreateDelegationDto
///
/// Properties:
/// * [delegateId] - User ID of the delegate (person receiving delegation)
/// * [permissionScope] - Permission scope object defining what is delegated
/// * [startDate] - Delegation start date (ISO 8601)
/// * [endDate] - Delegation end date (ISO 8601)
/// * [reason] - Reason for the delegation
@BuiltValue()
abstract class CreateDelegationDto
    implements Built<CreateDelegationDto, CreateDelegationDtoBuilder> {
  /// User ID of the delegate (person receiving delegation)
  @BuiltValueField(wireName: r'delegate_id')
  String get delegateId;

  /// Permission scope object defining what is delegated
  @BuiltValueField(wireName: r'permission_scope')
  DelegationPermissionScopeDto get permissionScope;

  /// Delegation start date (ISO 8601)
  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  /// Delegation end date (ISO 8601)
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Reason for the delegation
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  CreateDelegationDto._();

  factory CreateDelegationDto([void updates(CreateDelegationDtoBuilder b)]) =
      _$CreateDelegationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateDelegationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateDelegationDto> get serializer =>
      _$CreateDelegationDtoSerializer();
}

class _$CreateDelegationDtoSerializer
    implements PrimitiveSerializer<CreateDelegationDto> {
  @override
  final Iterable<Type> types = const [
    CreateDelegationDto,
    _$CreateDelegationDto,
  ];

  @override
  final String wireName = r'CreateDelegationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateDelegationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'delegate_id';
    yield serializers.serialize(
      object.delegateId,
      specifiedType: const FullType(String),
    );
    yield r'permission_scope';
    yield serializers.serialize(
      object.permissionScope,
      specifiedType: const FullType(DelegationPermissionScopeDto),
    );
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateDelegationDto object, {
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
    required CreateDelegationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'delegate_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.delegateId = valueDes;
          break;
        case r'permission_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DelegationPermissionScopeDto),
                  )
                  as DelegationPermissionScopeDto;
          result.permissionScope.replace(valueDes);
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateDelegationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateDelegationDtoBuilder();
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
