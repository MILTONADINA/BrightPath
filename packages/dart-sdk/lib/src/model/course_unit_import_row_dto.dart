//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_unit_import_row_dto.g.dart';

/// CourseUnitImportRowDto
///
/// Properties:
/// * [courseCode] - Course code to resolve the unit against
/// * [unitCode] - Unit code
/// * [unitName] - Unit name
/// * [credits]
/// * [description]
/// * [orderNumber]
@BuiltValue()
abstract class CourseUnitImportRowDto
    implements Built<CourseUnitImportRowDto, CourseUnitImportRowDtoBuilder> {
  /// Course code to resolve the unit against
  @BuiltValueField(wireName: r'course_code')
  String get courseCode;

  /// Unit code
  @BuiltValueField(wireName: r'unit_code')
  String get unitCode;

  /// Unit name
  @BuiltValueField(wireName: r'unit_name')
  String get unitName;

  @BuiltValueField(wireName: r'credits')
  num? get credits;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'order_number')
  num? get orderNumber;

  CourseUnitImportRowDto._();

  factory CourseUnitImportRowDto([
    void updates(CourseUnitImportRowDtoBuilder b),
  ]) = _$CourseUnitImportRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseUnitImportRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseUnitImportRowDto> get serializer =>
      _$CourseUnitImportRowDtoSerializer();
}

class _$CourseUnitImportRowDtoSerializer
    implements PrimitiveSerializer<CourseUnitImportRowDto> {
  @override
  final Iterable<Type> types = const [
    CourseUnitImportRowDto,
    _$CourseUnitImportRowDto,
  ];

  @override
  final String wireName = r'CourseUnitImportRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseUnitImportRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_code';
    yield serializers.serialize(
      object.courseCode,
      specifiedType: const FullType(String),
    );
    yield r'unit_code';
    yield serializers.serialize(
      object.unitCode,
      specifiedType: const FullType(String),
    );
    yield r'unit_name';
    yield serializers.serialize(
      object.unitName,
      specifiedType: const FullType(String),
    );
    if (object.credits != null) {
      yield r'credits';
      yield serializers.serialize(
        object.credits,
        specifiedType: const FullType(num),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.orderNumber != null) {
      yield r'order_number';
      yield serializers.serialize(
        object.orderNumber,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseUnitImportRowDto object, {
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
    required CourseUnitImportRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseCode = valueDes;
          break;
        case r'unit_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitCode = valueDes;
          break;
        case r'unit_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitName = valueDes;
          break;
        case r'credits':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.credits = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'order_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.orderNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseUnitImportRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseUnitImportRowDtoBuilder();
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
