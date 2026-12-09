//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'trip_assignment_view_dto.g.dart';

/// TripAssignmentViewDto
///
/// Properties:
/// * [id]
/// * [tripId]
/// * [studentId]
/// * [status]
@BuiltValue()
abstract class TripAssignmentViewDto
    implements Built<TripAssignmentViewDto, TripAssignmentViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tripId')
  String get tripId;

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'status')
  TripAssignmentViewDtoStatusEnum get status;
  // enum statusEnum {  assigned,  ended,  cancelled,  };

  TripAssignmentViewDto._();

  factory TripAssignmentViewDto([
    void updates(TripAssignmentViewDtoBuilder b),
  ]) = _$TripAssignmentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TripAssignmentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TripAssignmentViewDto> get serializer =>
      _$TripAssignmentViewDtoSerializer();
}

class _$TripAssignmentViewDtoSerializer
    implements PrimitiveSerializer<TripAssignmentViewDto> {
  @override
  final Iterable<Type> types = const [
    TripAssignmentViewDto,
    _$TripAssignmentViewDto,
  ];

  @override
  final String wireName = r'TripAssignmentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TripAssignmentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tripId';
    yield serializers.serialize(
      object.tripId,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TripAssignmentViewDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TripAssignmentViewDto object, {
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
    required TripAssignmentViewDtoBuilder result,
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
        case r'tripId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripId = valueDes;
          break;
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TripAssignmentViewDtoStatusEnum,
                    ),
                  )
                  as TripAssignmentViewDtoStatusEnum;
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
  TripAssignmentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TripAssignmentViewDtoBuilder();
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

class TripAssignmentViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'assigned')
  static const TripAssignmentViewDtoStatusEnum assigned =
      _$tripAssignmentViewDtoStatusEnum_assigned;
  @BuiltValueEnumConst(wireName: r'ended')
  static const TripAssignmentViewDtoStatusEnum ended =
      _$tripAssignmentViewDtoStatusEnum_ended;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const TripAssignmentViewDtoStatusEnum cancelled =
      _$tripAssignmentViewDtoStatusEnum_cancelled;

  static Serializer<TripAssignmentViewDtoStatusEnum> get serializer =>
      _$tripAssignmentViewDtoStatusEnumSerializer;

  const TripAssignmentViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TripAssignmentViewDtoStatusEnum> get values =>
      _$tripAssignmentViewDtoStatusEnumValues;
  static TripAssignmentViewDtoStatusEnum valueOf(String name) =>
      _$tripAssignmentViewDtoStatusEnumValueOf(name);
}
