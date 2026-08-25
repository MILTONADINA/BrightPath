//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_dto.g.dart';

/// CreateEmploymentDto
///
/// Properties:
/// * [companyName] - Company name
/// * [jobTitle] - Job title
/// * [industry] - Industry
/// * [startDate] - Employment start date
/// * [endDate] - Employment end date
/// * [isCurrent] - Is this current employment
@BuiltValue()
abstract class CreateEmploymentDto
    implements Built<CreateEmploymentDto, CreateEmploymentDtoBuilder> {
  /// Company name
  @BuiltValueField(wireName: r'company_name')
  String get companyName;

  /// Job title
  @BuiltValueField(wireName: r'job_title')
  String? get jobTitle;

  /// Industry
  @BuiltValueField(wireName: r'industry')
  String? get industry;

  /// Employment start date
  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  /// Employment end date
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Is this current employment
  @BuiltValueField(wireName: r'is_current')
  bool? get isCurrent;

  CreateEmploymentDto._();

  factory CreateEmploymentDto([void updates(CreateEmploymentDtoBuilder b)]) =
      _$CreateEmploymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentDto> get serializer =>
      _$CreateEmploymentDtoSerializer();
}

class _$CreateEmploymentDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentDto,
    _$CreateEmploymentDto,
  ];

  @override
  final String wireName = r'CreateEmploymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'company_name';
    yield serializers.serialize(
      object.companyName,
      specifiedType: const FullType(String),
    );
    if (object.jobTitle != null) {
      yield r'job_title';
      yield serializers.serialize(
        object.jobTitle,
        specifiedType: const FullType(String),
      );
    }
    if (object.industry != null) {
      yield r'industry';
      yield serializers.serialize(
        object.industry,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.isCurrent != null) {
      yield r'is_current';
      yield serializers.serialize(
        object.isCurrent,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentDto object, {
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
    required CreateEmploymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'company_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.companyName = valueDes;
          break;
        case r'job_title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jobTitle = valueDes;
          break;
        case r'industry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.industry = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentDtoBuilder();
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
