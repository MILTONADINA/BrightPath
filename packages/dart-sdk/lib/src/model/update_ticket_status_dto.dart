//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_ticket_status_dto.g.dart';

/// UpdateTicketStatusDto
///
/// Properties:
/// * [status] - New status for the ticket
@BuiltValue()
abstract class UpdateTicketStatusDto
    implements Built<UpdateTicketStatusDto, UpdateTicketStatusDtoBuilder> {
  /// New status for the ticket
  @BuiltValueField(wireName: r'status')
  UpdateTicketStatusDtoStatusEnum get status;
  // enum statusEnum {  open,  in_progress,  resolved,  closed,  };

  UpdateTicketStatusDto._();

  factory UpdateTicketStatusDto([
    void updates(UpdateTicketStatusDtoBuilder b),
  ]) = _$UpdateTicketStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTicketStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTicketStatusDto> get serializer =>
      _$UpdateTicketStatusDtoSerializer();
}

class _$UpdateTicketStatusDtoSerializer
    implements PrimitiveSerializer<UpdateTicketStatusDto> {
  @override
  final Iterable<Type> types = const [
    UpdateTicketStatusDto,
    _$UpdateTicketStatusDto,
  ];

  @override
  final String wireName = r'UpdateTicketStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTicketStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpdateTicketStatusDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTicketStatusDto object, {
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
    required UpdateTicketStatusDtoBuilder result,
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
                      UpdateTicketStatusDtoStatusEnum,
                    ),
                  )
                  as UpdateTicketStatusDtoStatusEnum;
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
  UpdateTicketStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTicketStatusDtoBuilder();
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

class UpdateTicketStatusDtoStatusEnum extends EnumClass {
  /// New status for the ticket
  @BuiltValueEnumConst(wireName: r'open')
  static const UpdateTicketStatusDtoStatusEnum open =
      _$updateTicketStatusDtoStatusEnum_open;

  /// New status for the ticket
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const UpdateTicketStatusDtoStatusEnum inProgress =
      _$updateTicketStatusDtoStatusEnum_inProgress;

  /// New status for the ticket
  @BuiltValueEnumConst(wireName: r'resolved')
  static const UpdateTicketStatusDtoStatusEnum resolved =
      _$updateTicketStatusDtoStatusEnum_resolved;

  /// New status for the ticket
  @BuiltValueEnumConst(wireName: r'closed')
  static const UpdateTicketStatusDtoStatusEnum closed =
      _$updateTicketStatusDtoStatusEnum_closed;

  static Serializer<UpdateTicketStatusDtoStatusEnum> get serializer =>
      _$updateTicketStatusDtoStatusEnumSerializer;

  const UpdateTicketStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateTicketStatusDtoStatusEnum> get values =>
      _$updateTicketStatusDtoStatusEnumValues;
  static UpdateTicketStatusDtoStatusEnum valueOf(String name) =>
      _$updateTicketStatusDtoStatusEnumValueOf(name);
}
