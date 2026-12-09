//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_model_accommodation_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_operations_item_response_dto.g.dart';

/// AlumniEventModelOperationsItemResponseDto
///
/// Properties:
/// * [reservationId]
/// * [state]
/// * [eventVersion]
/// * [guestCount]
/// * [accommodations]
/// * [feeClearance] - Present only when the caller holds alumni.event.fee.read
@BuiltValue()
abstract class AlumniEventModelOperationsItemResponseDto
    implements
        Built<
          AlumniEventModelOperationsItemResponseDto,
          AlumniEventModelOperationsItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'guest_count')
  num get guestCount;

  @BuiltValueField(wireName: r'accommodations')
  BuiltList<AlumniEventModelAccommodationResponseDto> get accommodations;

  /// Present only when the caller holds alumni.event.fee.read
  @BuiltValueField(wireName: r'fee_clearance')
  AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum? get feeClearance;
  // enum feeClearanceEnum {  CLEARED,  NOT_CLEARED,  UNKNOWN,  NOT_APPLICABLE,  };

  AlumniEventModelOperationsItemResponseDto._();

  factory AlumniEventModelOperationsItemResponseDto([
    void updates(AlumniEventModelOperationsItemResponseDtoBuilder b),
  ]) = _$AlumniEventModelOperationsItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelOperationsItemResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelOperationsItemResponseDto> get serializer =>
      _$AlumniEventModelOperationsItemResponseDtoSerializer();
}

class _$AlumniEventModelOperationsItemResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelOperationsItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelOperationsItemResponseDto,
    _$AlumniEventModelOperationsItemResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelOperationsItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelOperationsItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'guest_count';
    yield serializers.serialize(
      object.guestCount,
      specifiedType: const FullType(num),
    );
    yield r'accommodations';
    yield serializers.serialize(
      object.accommodations,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventModelAccommodationResponseDto),
      ]),
    );
    if (object.feeClearance != null) {
      yield r'fee_clearance';
      yield serializers.serialize(
        object.feeClearance,
        specifiedType: const FullType(
          AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelOperationsItemResponseDto object, {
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
    required AlumniEventModelOperationsItemResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'event_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.eventVersion = valueDes;
          break;
        case r'guest_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.guestCount = valueDes;
          break;
        case r'accommodations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniEventModelAccommodationResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniEventModelAccommodationResponseDto>;
          result.accommodations.replace(valueDes);
          break;
        case r'fee_clearance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum,
                    ),
                  )
                  as AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum;
          result.feeClearance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelOperationsItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelOperationsItemResponseDtoBuilder();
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

class AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum
    extends EnumClass {
  /// Present only when the caller holds alumni.event.fee.read
  @BuiltValueEnumConst(wireName: r'CLEARED')
  static const AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum
  CLEARED = _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnum_CLEARED;

  /// Present only when the caller holds alumni.event.fee.read
  @BuiltValueEnumConst(wireName: r'NOT_CLEARED')
  static const AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum
  NOT_CLEARED =
      _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnum_NOT_CLEARED;

  /// Present only when the caller holds alumni.event.fee.read
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum
  UNKNOWN = _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnum_UNKNOWN;

  /// Present only when the caller holds alumni.event.fee.read
  @BuiltValueEnumConst(wireName: r'NOT_APPLICABLE')
  static const AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum
  NOT_APPLICABLE =
      _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnum_NOT_APPLICABLE;

  static Serializer<AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum>
  get serializer =>
      _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnumSerializer;

  const AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum>
  get values =>
      _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnumValues;
  static AlumniEventModelOperationsItemResponseDtoFeeClearanceEnum valueOf(
    String name,
  ) => _$alumniEventModelOperationsItemResponseDtoFeeClearanceEnumValueOf(name);
}
