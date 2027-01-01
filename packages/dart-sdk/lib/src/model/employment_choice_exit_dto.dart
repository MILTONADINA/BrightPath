//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_choice_exit_dto.g.dart';

/// EmploymentChoiceExitDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [effectiveAt]
@BuiltValue()
abstract class EmploymentChoiceExitDto
    implements Built<EmploymentChoiceExitDto, EmploymentChoiceExitDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  EmploymentChoiceExitDtoStateEnum get state;
  // enum stateEnum {  scheduled,  effected,  };

  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  EmploymentChoiceExitDto._();

  factory EmploymentChoiceExitDto(
          [void updates(EmploymentChoiceExitDtoBuilder b)]) =
      _$EmploymentChoiceExitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentChoiceExitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentChoiceExitDto> get serializer =>
      _$EmploymentChoiceExitDtoSerializer();
}

class _$EmploymentChoiceExitDtoSerializer
    implements PrimitiveSerializer<EmploymentChoiceExitDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentChoiceExitDto,
    _$EmploymentChoiceExitDto
  ];

  @override
  final String wireName = r'EmploymentChoiceExitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentChoiceExitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(EmploymentChoiceExitDtoStateEnum),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentChoiceExitDto object, {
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
    required EmploymentChoiceExitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EmploymentChoiceExitDtoStateEnum),
          ) as EmploymentChoiceExitDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentChoiceExitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentChoiceExitDtoBuilder();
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

class EmploymentChoiceExitDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const EmploymentChoiceExitDtoStateEnum scheduled =
      _$employmentChoiceExitDtoStateEnum_scheduled;
  @BuiltValueEnumConst(wireName: r'effected')
  static const EmploymentChoiceExitDtoStateEnum effected =
      _$employmentChoiceExitDtoStateEnum_effected;

  static Serializer<EmploymentChoiceExitDtoStateEnum> get serializer =>
      _$employmentChoiceExitDtoStateEnumSerializer;

  const EmploymentChoiceExitDtoStateEnum._(String name) : super(name);

  static BuiltSet<EmploymentChoiceExitDtoStateEnum> get values =>
      _$employmentChoiceExitDtoStateEnumValues;
  static EmploymentChoiceExitDtoStateEnum valueOf(String name) =>
      _$employmentChoiceExitDtoStateEnumValueOf(name);
}
