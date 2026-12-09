//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_staff_assignment_create_dto.g.dart';

/// InstitutionModelStaffAssignmentCreateDto
///
/// Properties:
/// * [organizationId] - Leaf school organization (ADR-006); never the group root.
/// * [intentId] - Client intent id; send the same value as Idempotency-Key.
/// * [staffUserId] - The staff member (auth user id) being assigned.
/// * [operationId] - The exact operation this assignment permits.
/// * [effectiveFrom]
/// * [effectiveTo] - Must be after effective_from.
@BuiltValue()
abstract class InstitutionModelStaffAssignmentCreateDto
    implements
        Built<
          InstitutionModelStaffAssignmentCreateDto,
          InstitutionModelStaffAssignmentCreateDtoBuilder
        > {
  /// Leaf school organization (ADR-006); never the group root.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id; send the same value as Idempotency-Key.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The staff member (auth user id) being assigned.
  @BuiltValueField(wireName: r'staff_user_id')
  String get staffUserId;

  /// The exact operation this assignment permits.
  @BuiltValueField(wireName: r'operation_id')
  InstitutionModelStaffAssignmentCreateDtoOperationIdEnum get operationId;
  // enum operationIdEnum {  institution-model.communication.compose,  institution-model.communication.dispatch,  };

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Must be after effective_from.
  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  InstitutionModelStaffAssignmentCreateDto._();

  factory InstitutionModelStaffAssignmentCreateDto([
    void updates(InstitutionModelStaffAssignmentCreateDtoBuilder b),
  ]) = _$InstitutionModelStaffAssignmentCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelStaffAssignmentCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelStaffAssignmentCreateDto> get serializer =>
      _$InstitutionModelStaffAssignmentCreateDtoSerializer();
}

class _$InstitutionModelStaffAssignmentCreateDtoSerializer
    implements PrimitiveSerializer<InstitutionModelStaffAssignmentCreateDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelStaffAssignmentCreateDto,
    _$InstitutionModelStaffAssignmentCreateDto,
  ];

  @override
  final String wireName = r'InstitutionModelStaffAssignmentCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelStaffAssignmentCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'staff_user_id';
    yield serializers.serialize(
      object.staffUserId,
      specifiedType: const FullType(String),
    );
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(
        InstitutionModelStaffAssignmentCreateDtoOperationIdEnum,
      ),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelStaffAssignmentCreateDto object, {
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
    required InstitutionModelStaffAssignmentCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'staff_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffUserId = valueDes;
          break;
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelStaffAssignmentCreateDtoOperationIdEnum,
                    ),
                  )
                  as InstitutionModelStaffAssignmentCreateDtoOperationIdEnum;
          result.operationId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelStaffAssignmentCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelStaffAssignmentCreateDtoBuilder();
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

class InstitutionModelStaffAssignmentCreateDtoOperationIdEnum
    extends EnumClass {
  /// The exact operation this assignment permits.
  @BuiltValueEnumConst(wireName: r'institution-model.communication.compose')
  static const InstitutionModelStaffAssignmentCreateDtoOperationIdEnum
  institutionModelPeriodCommunicationPeriodCompose =
      _$institutionModelStaffAssignmentCreateDtoOperationIdEnum_institutionModelPeriodCommunicationPeriodCompose;

  /// The exact operation this assignment permits.
  @BuiltValueEnumConst(wireName: r'institution-model.communication.dispatch')
  static const InstitutionModelStaffAssignmentCreateDtoOperationIdEnum
  institutionModelPeriodCommunicationPeriodDispatch =
      _$institutionModelStaffAssignmentCreateDtoOperationIdEnum_institutionModelPeriodCommunicationPeriodDispatch;

  static Serializer<InstitutionModelStaffAssignmentCreateDtoOperationIdEnum>
  get serializer =>
      _$institutionModelStaffAssignmentCreateDtoOperationIdEnumSerializer;

  const InstitutionModelStaffAssignmentCreateDtoOperationIdEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelStaffAssignmentCreateDtoOperationIdEnum>
  get values => _$institutionModelStaffAssignmentCreateDtoOperationIdEnumValues;
  static InstitutionModelStaffAssignmentCreateDtoOperationIdEnum valueOf(
    String name,
  ) => _$institutionModelStaffAssignmentCreateDtoOperationIdEnumValueOf(name);
}
