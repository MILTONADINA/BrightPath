//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'source_ref_dto.g.dart';

/// SourceRefDto
///
/// Properties:
/// * [kind]
/// * [id]
/// * [version]
@BuiltValue()
abstract class SourceRefDto
    implements Built<SourceRefDto, SourceRefDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  SourceRefDtoKindEnum get kind;
  // enum kindEnum {  ABSENCE_RECORD,  OBSERVATION_NOTES,  TIMESHEET_VERSION,  LEAVE_REQUEST_VERSION,  STUDENT_FEEDBACK,  GUARDIAN_FEEDBACK,  };

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  SourceRefDto._();

  factory SourceRefDto([void updates(SourceRefDtoBuilder b)]) = _$SourceRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SourceRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SourceRefDto> get serializer => _$SourceRefDtoSerializer();
}

class _$SourceRefDtoSerializer implements PrimitiveSerializer<SourceRefDto> {
  @override
  final Iterable<Type> types = const [SourceRefDto, _$SourceRefDto];

  @override
  final String wireName = r'SourceRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SourceRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(SourceRefDtoKindEnum),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SourceRefDto object, {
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
    required SourceRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SourceRefDtoKindEnum),
          ) as SourceRefDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SourceRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SourceRefDtoBuilder();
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

class SourceRefDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ABSENCE_RECORD')
  static const SourceRefDtoKindEnum ABSENCE_RECORD =
      _$sourceRefDtoKindEnum_ABSENCE_RECORD;
  @BuiltValueEnumConst(wireName: r'OBSERVATION_NOTES')
  static const SourceRefDtoKindEnum OBSERVATION_NOTES =
      _$sourceRefDtoKindEnum_OBSERVATION_NOTES;
  @BuiltValueEnumConst(wireName: r'TIMESHEET_VERSION')
  static const SourceRefDtoKindEnum TIMESHEET_VERSION =
      _$sourceRefDtoKindEnum_TIMESHEET_VERSION;
  @BuiltValueEnumConst(wireName: r'LEAVE_REQUEST_VERSION')
  static const SourceRefDtoKindEnum LEAVE_REQUEST_VERSION =
      _$sourceRefDtoKindEnum_LEAVE_REQUEST_VERSION;
  @BuiltValueEnumConst(wireName: r'STUDENT_FEEDBACK')
  static const SourceRefDtoKindEnum STUDENT_FEEDBACK =
      _$sourceRefDtoKindEnum_STUDENT_FEEDBACK;
  @BuiltValueEnumConst(wireName: r'GUARDIAN_FEEDBACK')
  static const SourceRefDtoKindEnum GUARDIAN_FEEDBACK =
      _$sourceRefDtoKindEnum_GUARDIAN_FEEDBACK;

  static Serializer<SourceRefDtoKindEnum> get serializer =>
      _$sourceRefDtoKindEnumSerializer;

  const SourceRefDtoKindEnum._(String name) : super(name);

  static BuiltSet<SourceRefDtoKindEnum> get values =>
      _$sourceRefDtoKindEnumValues;
  static SourceRefDtoKindEnum valueOf(String name) =>
      _$sourceRefDtoKindEnumValueOf(name);
}
