//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_reservation_dto.g.dart';

/// TertiaryRegistrationReservationDto
///
/// Properties:
/// * [offeringId]
/// * [outcome]
@BuiltValue()
abstract class TertiaryRegistrationReservationDto
    implements
        Built<
          TertiaryRegistrationReservationDto,
          TertiaryRegistrationReservationDtoBuilder
        > {
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryRegistrationReservationDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  reserved,  };

  TertiaryRegistrationReservationDto._();

  factory TertiaryRegistrationReservationDto([
    void updates(TertiaryRegistrationReservationDtoBuilder b),
  ]) = _$TertiaryRegistrationReservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationReservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationReservationDto> get serializer =>
      _$TertiaryRegistrationReservationDtoSerializer();
}

class _$TertiaryRegistrationReservationDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationReservationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationReservationDto,
    _$TertiaryRegistrationReservationDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationReservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationReservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        TertiaryRegistrationReservationDtoOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationReservationDto object, {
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
    required TertiaryRegistrationReservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationReservationDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryRegistrationReservationDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationReservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationReservationDtoBuilder();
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

class TertiaryRegistrationReservationDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reserved')
  static const TertiaryRegistrationReservationDtoOutcomeEnum reserved =
      _$tertiaryRegistrationReservationDtoOutcomeEnum_reserved;

  static Serializer<TertiaryRegistrationReservationDtoOutcomeEnum>
  get serializer => _$tertiaryRegistrationReservationDtoOutcomeEnumSerializer;

  const TertiaryRegistrationReservationDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationReservationDtoOutcomeEnum> get values =>
      _$tertiaryRegistrationReservationDtoOutcomeEnumValues;
  static TertiaryRegistrationReservationDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryRegistrationReservationDtoOutcomeEnumValueOf(name);
}
