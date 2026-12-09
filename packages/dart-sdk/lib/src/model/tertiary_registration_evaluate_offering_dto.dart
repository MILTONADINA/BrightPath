//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_evaluate_offering_dto.g.dart';

/// TertiaryRegistrationEvaluateOfferingDto
///
/// Properties:
/// * [offeringId]
/// * [failing] - Every failing predicate; empty when the offering is valid
@BuiltValue()
abstract class TertiaryRegistrationEvaluateOfferingDto
    implements
        Built<
          TertiaryRegistrationEvaluateOfferingDto,
          TertiaryRegistrationEvaluateOfferingDtoBuilder
        > {
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Every failing predicate; empty when the offering is valid
  @BuiltValueField(wireName: r'failing')
  BuiltList<TertiaryRegistrationEvaluateOfferingDtoFailingEnum> get failing;
  // enum failingEnum {  authority,  membership,  window,  prerequisite,  corequisite,  repeat,  load,  accommodation,  timetable_collision,  };

  TertiaryRegistrationEvaluateOfferingDto._();

  factory TertiaryRegistrationEvaluateOfferingDto([
    void updates(TertiaryRegistrationEvaluateOfferingDtoBuilder b),
  ]) = _$TertiaryRegistrationEvaluateOfferingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationEvaluateOfferingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationEvaluateOfferingDto> get serializer =>
      _$TertiaryRegistrationEvaluateOfferingDtoSerializer();
}

class _$TertiaryRegistrationEvaluateOfferingDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationEvaluateOfferingDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationEvaluateOfferingDto,
    _$TertiaryRegistrationEvaluateOfferingDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationEvaluateOfferingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationEvaluateOfferingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'failing';
    yield serializers.serialize(
      object.failing,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryRegistrationEvaluateOfferingDtoFailingEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationEvaluateOfferingDto object, {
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
    required TertiaryRegistrationEvaluateOfferingDtoBuilder result,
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
        case r'failing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        TertiaryRegistrationEvaluateOfferingDtoFailingEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    TertiaryRegistrationEvaluateOfferingDtoFailingEnum
                  >;
          result.failing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationEvaluateOfferingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationEvaluateOfferingDtoBuilder();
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

class TertiaryRegistrationEvaluateOfferingDtoFailingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'authority')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum authority =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_authority;
  @BuiltValueEnumConst(wireName: r'membership')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum membership =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_membership;
  @BuiltValueEnumConst(wireName: r'window')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum window =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_window;
  @BuiltValueEnumConst(wireName: r'prerequisite')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum prerequisite =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_prerequisite;
  @BuiltValueEnumConst(wireName: r'corequisite')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum corequisite =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_corequisite;
  @BuiltValueEnumConst(wireName: r'repeat')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum repeat =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_repeat;
  @BuiltValueEnumConst(wireName: r'load')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum load =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_load;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum
  accommodation =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_accommodation;
  @BuiltValueEnumConst(wireName: r'timetable_collision')
  static const TertiaryRegistrationEvaluateOfferingDtoFailingEnum
  timetableCollision =
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnum_timetableCollision;

  static Serializer<TertiaryRegistrationEvaluateOfferingDtoFailingEnum>
  get serializer =>
      _$tertiaryRegistrationEvaluateOfferingDtoFailingEnumSerializer;

  const TertiaryRegistrationEvaluateOfferingDtoFailingEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationEvaluateOfferingDtoFailingEnum>
  get values => _$tertiaryRegistrationEvaluateOfferingDtoFailingEnumValues;
  static TertiaryRegistrationEvaluateOfferingDtoFailingEnum valueOf(
    String name,
  ) => _$tertiaryRegistrationEvaluateOfferingDtoFailingEnumValueOf(name);
}
