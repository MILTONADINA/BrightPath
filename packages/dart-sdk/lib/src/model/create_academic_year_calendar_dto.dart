//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_year_term_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_academic_year_calendar_dto.g.dart';

/// CreateAcademicYearCalendarDto
///
/// Properties:
/// * [name] - Academic year name
/// * [startDate] - Academic year start date
/// * [endDate] - Academic year end date
/// * [terms] - Terms within the academic year
@BuiltValue()
abstract class CreateAcademicYearCalendarDto
    implements
        Built<
          CreateAcademicYearCalendarDto,
          CreateAcademicYearCalendarDtoBuilder
        > {
  /// Academic year name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Academic year start date
  @BuiltValueField(wireName: r'startDate')
  String get startDate;

  /// Academic year end date
  @BuiltValueField(wireName: r'endDate')
  String get endDate;

  /// Terms within the academic year
  @BuiltValueField(wireName: r'terms')
  BuiltList<AcademicYearTermDto>? get terms;

  CreateAcademicYearCalendarDto._();

  factory CreateAcademicYearCalendarDto([
    void updates(CreateAcademicYearCalendarDtoBuilder b),
  ]) = _$CreateAcademicYearCalendarDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAcademicYearCalendarDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAcademicYearCalendarDto> get serializer =>
      _$CreateAcademicYearCalendarDtoSerializer();
}

class _$CreateAcademicYearCalendarDtoSerializer
    implements PrimitiveSerializer<CreateAcademicYearCalendarDto> {
  @override
  final Iterable<Type> types = const [
    CreateAcademicYearCalendarDto,
    _$CreateAcademicYearCalendarDto,
  ];

  @override
  final String wireName = r'CreateAcademicYearCalendarDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAcademicYearCalendarDto object, {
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
    if (object.terms != null) {
      yield r'terms';
      yield serializers.serialize(
        object.terms,
        specifiedType: const FullType(BuiltList, [
          FullType(AcademicYearTermDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAcademicYearCalendarDto object, {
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
    required CreateAcademicYearCalendarDtoBuilder result,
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
        case r'terms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicYearTermDto),
                    ]),
                  )
                  as BuiltList<AcademicYearTermDto>;
          result.terms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAcademicYearCalendarDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAcademicYearCalendarDtoBuilder();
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
