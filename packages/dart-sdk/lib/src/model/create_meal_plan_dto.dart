//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_meal_plan_dto.g.dart';

/// CreateMealPlanDto
///
/// Properties:
/// * [date] - Meal date
/// * [mealType] - Meal type
/// * [mainCourse] - Main course
/// * [sides] - Side dishes
/// * [dessert] - Dessert
@BuiltValue()
abstract class CreateMealPlanDto
    implements Built<CreateMealPlanDto, CreateMealPlanDtoBuilder> {
  /// Meal date
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Meal type
  @BuiltValueField(wireName: r'meal_type')
  CreateMealPlanDtoMealTypeEnum get mealType;
  // enum mealTypeEnum {  breakfast,  lunch,  dinner,  snack,  };

  /// Main course
  @BuiltValueField(wireName: r'main_course')
  String get mainCourse;

  /// Side dishes
  @BuiltValueField(wireName: r'sides')
  String? get sides;

  /// Dessert
  @BuiltValueField(wireName: r'dessert')
  String? get dessert;

  CreateMealPlanDto._();

  factory CreateMealPlanDto([void updates(CreateMealPlanDtoBuilder b)]) =
      _$CreateMealPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMealPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMealPlanDto> get serializer =>
      _$CreateMealPlanDtoSerializer();
}

class _$CreateMealPlanDtoSerializer
    implements PrimitiveSerializer<CreateMealPlanDto> {
  @override
  final Iterable<Type> types = const [CreateMealPlanDto, _$CreateMealPlanDto];

  @override
  final String wireName = r'CreateMealPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMealPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    yield r'meal_type';
    yield serializers.serialize(
      object.mealType,
      specifiedType: const FullType(CreateMealPlanDtoMealTypeEnum),
    );
    yield r'main_course';
    yield serializers.serialize(
      object.mainCourse,
      specifiedType: const FullType(String),
    );
    if (object.sides != null) {
      yield r'sides';
      yield serializers.serialize(
        object.sides,
        specifiedType: const FullType(String),
      );
    }
    if (object.dessert != null) {
      yield r'dessert';
      yield serializers.serialize(
        object.dessert,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMealPlanDto object, {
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
    required CreateMealPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        case r'meal_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMealPlanDtoMealTypeEnum,
                    ),
                  )
                  as CreateMealPlanDtoMealTypeEnum;
          result.mealType = valueDes;
          break;
        case r'main_course':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mainCourse = valueDes;
          break;
        case r'sides':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sides = valueDes;
          break;
        case r'dessert':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dessert = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMealPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMealPlanDtoBuilder();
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

class CreateMealPlanDtoMealTypeEnum extends EnumClass {
  /// Meal type
  @BuiltValueEnumConst(wireName: r'breakfast')
  static const CreateMealPlanDtoMealTypeEnum breakfast =
      _$createMealPlanDtoMealTypeEnum_breakfast;

  /// Meal type
  @BuiltValueEnumConst(wireName: r'lunch')
  static const CreateMealPlanDtoMealTypeEnum lunch =
      _$createMealPlanDtoMealTypeEnum_lunch;

  /// Meal type
  @BuiltValueEnumConst(wireName: r'dinner')
  static const CreateMealPlanDtoMealTypeEnum dinner =
      _$createMealPlanDtoMealTypeEnum_dinner;

  /// Meal type
  @BuiltValueEnumConst(wireName: r'snack')
  static const CreateMealPlanDtoMealTypeEnum snack =
      _$createMealPlanDtoMealTypeEnum_snack;

  static Serializer<CreateMealPlanDtoMealTypeEnum> get serializer =>
      _$createMealPlanDtoMealTypeEnumSerializer;

  const CreateMealPlanDtoMealTypeEnum._(String name) : super(name);

  static BuiltSet<CreateMealPlanDtoMealTypeEnum> get values =>
      _$createMealPlanDtoMealTypeEnumValues;
  static CreateMealPlanDtoMealTypeEnum valueOf(String name) =>
      _$createMealPlanDtoMealTypeEnumValueOf(name);
}
