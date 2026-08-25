//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'appoint_prefect_dto.g.dart';

/// AppointPrefectDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [position] - Prefect position title
/// * [appointmentDate] - Appointment date in ISO 8601 format
/// * [category] - Board category
/// * [houseName] - House name (for house prefects)
/// * [responsibilities] - Duties/responsibilities
/// * [term] - Academic term
@BuiltValue()
abstract class AppointPrefectDto
    implements Built<AppointPrefectDto, AppointPrefectDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Prefect position title
  @BuiltValueField(wireName: r'position')
  String get position;

  /// Appointment date in ISO 8601 format
  @BuiltValueField(wireName: r'appointment_date')
  String? get appointmentDate;

  /// Board category
  @BuiltValueField(wireName: r'category')
  AppointPrefectDtoCategoryEnum? get category;
  // enum categoryEnum {  school,  house,  class,  department,  };

  /// House name (for house prefects)
  @BuiltValueField(wireName: r'house_name')
  String? get houseName;

  /// Duties/responsibilities
  @BuiltValueField(wireName: r'responsibilities')
  BuiltList<String>? get responsibilities;

  /// Academic term
  @BuiltValueField(wireName: r'term')
  String? get term;

  AppointPrefectDto._();

  factory AppointPrefectDto([void updates(AppointPrefectDtoBuilder b)]) =
      _$AppointPrefectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppointPrefectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppointPrefectDto> get serializer =>
      _$AppointPrefectDtoSerializer();
}

class _$AppointPrefectDtoSerializer
    implements PrimitiveSerializer<AppointPrefectDto> {
  @override
  final Iterable<Type> types = const [AppointPrefectDto, _$AppointPrefectDto];

  @override
  final String wireName = r'AppointPrefectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppointPrefectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'position';
    yield serializers.serialize(
      object.position,
      specifiedType: const FullType(String),
    );
    if (object.appointmentDate != null) {
      yield r'appointment_date';
      yield serializers.serialize(
        object.appointmentDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(AppointPrefectDtoCategoryEnum),
      );
    }
    if (object.houseName != null) {
      yield r'house_name';
      yield serializers.serialize(
        object.houseName,
        specifiedType: const FullType(String),
      );
    }
    if (object.responsibilities != null) {
      yield r'responsibilities';
      yield serializers.serialize(
        object.responsibilities,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.term != null) {
      yield r'term';
      yield serializers.serialize(
        object.term,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AppointPrefectDto object, {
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
    required AppointPrefectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'position':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.position = valueDes;
          break;
        case r'appointment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appointmentDate = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AppointPrefectDtoCategoryEnum,
                    ),
                  )
                  as AppointPrefectDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'house_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.houseName = valueDes;
          break;
        case r'responsibilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.responsibilities.replace(valueDes);
          break;
        case r'term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.term = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AppointPrefectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppointPrefectDtoBuilder();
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

class AppointPrefectDtoCategoryEnum extends EnumClass {
  /// Board category
  @BuiltValueEnumConst(wireName: r'school')
  static const AppointPrefectDtoCategoryEnum school =
      _$appointPrefectDtoCategoryEnum_school;

  /// Board category
  @BuiltValueEnumConst(wireName: r'house')
  static const AppointPrefectDtoCategoryEnum house =
      _$appointPrefectDtoCategoryEnum_house;

  /// Board category
  @BuiltValueEnumConst(wireName: r'class')
  static const AppointPrefectDtoCategoryEnum class_ =
      _$appointPrefectDtoCategoryEnum_class_;

  /// Board category
  @BuiltValueEnumConst(wireName: r'department')
  static const AppointPrefectDtoCategoryEnum department =
      _$appointPrefectDtoCategoryEnum_department;

  static Serializer<AppointPrefectDtoCategoryEnum> get serializer =>
      _$appointPrefectDtoCategoryEnumSerializer;

  const AppointPrefectDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<AppointPrefectDtoCategoryEnum> get values =>
      _$appointPrefectDtoCategoryEnumValues;
  static AppointPrefectDtoCategoryEnum valueOf(String name) =>
      _$appointPrefectDtoCategoryEnumValueOf(name);
}
