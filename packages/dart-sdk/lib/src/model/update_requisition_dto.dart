//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_requisition_dto.g.dart';

/// UpdateRequisitionDto
///
/// Properties:
/// * [status]
@BuiltValue()
abstract class UpdateRequisitionDto
    implements Built<UpdateRequisitionDto, UpdateRequisitionDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  UpdateRequisitionDtoStatusEnum get status;
  // enum statusEnum {  approved,  rejected,  processing,  completed,  pending,  };

  UpdateRequisitionDto._();

  factory UpdateRequisitionDto([void updates(UpdateRequisitionDtoBuilder b)]) =
      _$UpdateRequisitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateRequisitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateRequisitionDto> get serializer =>
      _$UpdateRequisitionDtoSerializer();
}

class _$UpdateRequisitionDtoSerializer
    implements PrimitiveSerializer<UpdateRequisitionDto> {
  @override
  final Iterable<Type> types = const [
    UpdateRequisitionDto,
    _$UpdateRequisitionDto,
  ];

  @override
  final String wireName = r'UpdateRequisitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateRequisitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpdateRequisitionDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateRequisitionDto object, {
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
    required UpdateRequisitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateRequisitionDtoStatusEnum,
                    ),
                  )
                  as UpdateRequisitionDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateRequisitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateRequisitionDtoBuilder();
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

class UpdateRequisitionDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const UpdateRequisitionDtoStatusEnum approved =
      _$updateRequisitionDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const UpdateRequisitionDtoStatusEnum rejected =
      _$updateRequisitionDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'processing')
  static const UpdateRequisitionDtoStatusEnum processing =
      _$updateRequisitionDtoStatusEnum_processing;
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdateRequisitionDtoStatusEnum completed =
      _$updateRequisitionDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'pending')
  static const UpdateRequisitionDtoStatusEnum pending =
      _$updateRequisitionDtoStatusEnum_pending;

  static Serializer<UpdateRequisitionDtoStatusEnum> get serializer =>
      _$updateRequisitionDtoStatusEnumSerializer;

  const UpdateRequisitionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateRequisitionDtoStatusEnum> get values =>
      _$updateRequisitionDtoStatusEnumValues;
  static UpdateRequisitionDtoStatusEnum valueOf(String name) =>
      _$updateRequisitionDtoStatusEnumValueOf(name);
}
