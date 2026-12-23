//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_standing_dto.g.dart';

/// SchoolStandingDto
///
/// Properties:
/// * [state]
/// * [daysLeft]
/// * [trialEndsAt]
/// * [mayWrite]
@BuiltValue()
abstract class SchoolStandingDto
    implements Built<SchoolStandingDto, SchoolStandingDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  SchoolStandingDtoStateEnum get state;
  // enum stateEnum {  trial,  paid,  grace,  read_only,  restricted,  };

  @BuiltValueField(wireName: r'daysLeft')
  num get daysLeft;

  @BuiltValueField(wireName: r'trialEndsAt')
  DateTime get trialEndsAt;

  @BuiltValueField(wireName: r'mayWrite')
  bool get mayWrite;

  SchoolStandingDto._();

  factory SchoolStandingDto([void updates(SchoolStandingDtoBuilder b)]) =
      _$SchoolStandingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolStandingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolStandingDto> get serializer =>
      _$SchoolStandingDtoSerializer();
}

class _$SchoolStandingDtoSerializer
    implements PrimitiveSerializer<SchoolStandingDto> {
  @override
  final Iterable<Type> types = const [SchoolStandingDto, _$SchoolStandingDto];

  @override
  final String wireName = r'SchoolStandingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolStandingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SchoolStandingDtoStateEnum),
    );
    yield r'daysLeft';
    yield serializers.serialize(
      object.daysLeft,
      specifiedType: const FullType(num),
    );
    yield r'trialEndsAt';
    yield serializers.serialize(
      object.trialEndsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'mayWrite';
    yield serializers.serialize(
      object.mayWrite,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolStandingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SchoolStandingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolStandingDtoStateEnum),
          ) as SchoolStandingDtoStateEnum;
          result.state = valueDes;
          break;
        case r'daysLeft':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.daysLeft = valueDes;
          break;
        case r'trialEndsAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.trialEndsAt = valueDes;
          break;
        case r'mayWrite':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.mayWrite = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolStandingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolStandingDtoBuilder();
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

class SchoolStandingDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'trial')
  static const SchoolStandingDtoStateEnum trial =
      _$schoolStandingDtoStateEnum_trial;
  @BuiltValueEnumConst(wireName: r'paid')
  static const SchoolStandingDtoStateEnum paid =
      _$schoolStandingDtoStateEnum_paid;
  @BuiltValueEnumConst(wireName: r'grace')
  static const SchoolStandingDtoStateEnum grace =
      _$schoolStandingDtoStateEnum_grace;
  @BuiltValueEnumConst(wireName: r'read_only')
  static const SchoolStandingDtoStateEnum readOnly =
      _$schoolStandingDtoStateEnum_readOnly;
  @BuiltValueEnumConst(wireName: r'restricted')
  static const SchoolStandingDtoStateEnum restricted =
      _$schoolStandingDtoStateEnum_restricted;

  static Serializer<SchoolStandingDtoStateEnum> get serializer =>
      _$schoolStandingDtoStateEnumSerializer;

  const SchoolStandingDtoStateEnum._(String name) : super(name);

  static BuiltSet<SchoolStandingDtoStateEnum> get values =>
      _$schoolStandingDtoStateEnumValues;
  static SchoolStandingDtoStateEnum valueOf(String name) =>
      _$schoolStandingDtoStateEnumValueOf(name);
}
