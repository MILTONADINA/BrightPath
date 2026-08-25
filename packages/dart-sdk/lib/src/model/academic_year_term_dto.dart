//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_year_term_dto.g.dart';

/// AcademicYearTermDto
///
/// Properties:
/// * [name] - Term name
/// * [startDate] - Term start date
/// * [endDate] - Term end date
@BuiltValue()
abstract class AcademicYearTermDto
    implements Built<AcademicYearTermDto, AcademicYearTermDtoBuilder> {
  /// Term name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Term start date
  @BuiltValueField(wireName: r'startDate')
  String get startDate;

  /// Term end date
  @BuiltValueField(wireName: r'endDate')
  String get endDate;

  AcademicYearTermDto._();

  factory AcademicYearTermDto([void updates(AcademicYearTermDtoBuilder b)]) =
      _$AcademicYearTermDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicYearTermDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicYearTermDto> get serializer =>
      _$AcademicYearTermDtoSerializer();
}

class _$AcademicYearTermDtoSerializer
    implements PrimitiveSerializer<AcademicYearTermDto> {
  @override
  final Iterable<Type> types = const [
    AcademicYearTermDto,
    _$AcademicYearTermDto,
  ];

  @override
  final String wireName = r'AcademicYearTermDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicYearTermDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'startDate';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'endDate';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicYearTermDto object, {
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
    required AcademicYearTermDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'startDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'endDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicYearTermDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicYearTermDtoBuilder();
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
