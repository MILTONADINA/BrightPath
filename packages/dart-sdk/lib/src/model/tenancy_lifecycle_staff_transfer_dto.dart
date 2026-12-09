//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_staff_transfer_dto.g.dart';

/// TenancyLifecycleStaffTransferDto
///
/// Properties:
/// * [staffId] - staff.id of the person transferred
/// * [sourceOrganizationId] - Source leaf school the caller observed the assignment in (compare-and-set)
/// * [destinationOrganizationId] - Destination sibling leaf school
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleStaffTransferDto
    implements
        Built<
          TenancyLifecycleStaffTransferDto,
          TenancyLifecycleStaffTransferDtoBuilder
        > {
  /// staff.id of the person transferred
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Source leaf school the caller observed the assignment in (compare-and-set)
  @BuiltValueField(wireName: r'source_organization_id')
  String get sourceOrganizationId;

  /// Destination sibling leaf school
  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleStaffTransferDto._();

  factory TenancyLifecycleStaffTransferDto([
    void updates(TenancyLifecycleStaffTransferDtoBuilder b),
  ]) = _$TenancyLifecycleStaffTransferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleStaffTransferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleStaffTransferDto> get serializer =>
      _$TenancyLifecycleStaffTransferDtoSerializer();
}

class _$TenancyLifecycleStaffTransferDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleStaffTransferDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleStaffTransferDto,
    _$TenancyLifecycleStaffTransferDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleStaffTransferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleStaffTransferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'source_organization_id';
    yield serializers.serialize(
      object.sourceOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleStaffTransferDto object, {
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
    required TenancyLifecycleStaffTransferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'source_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceOrganizationId = valueDes;
          break;
        case r'destination_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationOrganizationId = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleStaffTransferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleStaffTransferDtoBuilder();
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
