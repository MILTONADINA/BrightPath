//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_system_dto.g.dart';

/// GradingSystemDto
///
/// Properties:
/// * [systemType] - Type of grading system
/// * [isActive] - Whether this system is active
/// * [isDefault] - Whether this is the default grading system
@BuiltValue()
abstract class GradingSystemDto
    implements Built<GradingSystemDto, GradingSystemDtoBuilder> {
  /// Type of grading system
  @BuiltValueField(wireName: r'system_type')
  GradingSystemDtoSystemTypeEnum get systemType;
  // enum systemTypeEnum {  percentage,  letter,  points,  };

  /// Whether this system is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Whether this is the default grading system
  @BuiltValueField(wireName: r'is_default')
  bool? get isDefault;

  GradingSystemDto._();

  factory GradingSystemDto([void updates(GradingSystemDtoBuilder b)]) =
      _$GradingSystemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradingSystemDtoBuilder b) => b
    ..isActive = true
    ..isDefault = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingSystemDto> get serializer =>
      _$GradingSystemDtoSerializer();
}

class _$GradingSystemDtoSerializer
    implements PrimitiveSerializer<GradingSystemDto> {
  @override
  final Iterable<Type> types = const [GradingSystemDto, _$GradingSystemDto];

  @override
  final String wireName = r'GradingSystemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingSystemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'system_type';
    yield serializers.serialize(
      object.systemType,
      specifiedType: const FullType(GradingSystemDtoSystemTypeEnum),
    );
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isDefault != null) {
      yield r'is_default';
      yield serializers.serialize(
        object.isDefault,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GradingSystemDto object, {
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
    required GradingSystemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'system_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradingSystemDtoSystemTypeEnum,
                    ),
                  )
                  as GradingSystemDtoSystemTypeEnum;
          result.systemType = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'is_default':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isDefault = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradingSystemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradingSystemDtoBuilder();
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

class GradingSystemDtoSystemTypeEnum extends EnumClass {
  /// Type of grading system
  @BuiltValueEnumConst(wireName: r'percentage')
  static const GradingSystemDtoSystemTypeEnum percentage =
      _$gradingSystemDtoSystemTypeEnum_percentage;

  /// Type of grading system
  @BuiltValueEnumConst(wireName: r'letter')
  static const GradingSystemDtoSystemTypeEnum letter =
      _$gradingSystemDtoSystemTypeEnum_letter;

  /// Type of grading system
  @BuiltValueEnumConst(wireName: r'points')
  static const GradingSystemDtoSystemTypeEnum points =
      _$gradingSystemDtoSystemTypeEnum_points;

  static Serializer<GradingSystemDtoSystemTypeEnum> get serializer =>
      _$gradingSystemDtoSystemTypeEnumSerializer;

  const GradingSystemDtoSystemTypeEnum._(String name) : super(name);

  static BuiltSet<GradingSystemDtoSystemTypeEnum> get values =>
      _$gradingSystemDtoSystemTypeEnumValues;
  static GradingSystemDtoSystemTypeEnum valueOf(String name) =>
      _$gradingSystemDtoSystemTypeEnumValueOf(name);
}
