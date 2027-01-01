//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_supervisor_qualification_dto.g.dart';

/// RecordSupervisorQualificationDto
///
/// Properties:
/// * [code] - Qualification code a supervision rule requires
/// * [validFrom] - A past instant
/// * [validTo]
@BuiltValue()
abstract class RecordSupervisorQualificationDto
    implements
        Built<RecordSupervisorQualificationDto,
            RecordSupervisorQualificationDtoBuilder> {
  /// Qualification code a supervision rule requires
  @BuiltValueField(wireName: r'code')
  String get code;

  /// A past instant
  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  RecordSupervisorQualificationDto._();

  factory RecordSupervisorQualificationDto(
          [void updates(RecordSupervisorQualificationDtoBuilder b)]) =
      _$RecordSupervisorQualificationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSupervisorQualificationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSupervisorQualificationDto> get serializer =>
      _$RecordSupervisorQualificationDtoSerializer();
}

class _$RecordSupervisorQualificationDtoSerializer
    implements PrimitiveSerializer<RecordSupervisorQualificationDto> {
  @override
  final Iterable<Type> types = const [
    RecordSupervisorQualificationDto,
    _$RecordSupervisorQualificationDto
  ];

  @override
  final String wireName = r'RecordSupervisorQualificationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSupervisorQualificationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.validTo != null) {
      yield r'valid_to';
      yield serializers.serialize(
        object.validTo,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSupervisorQualificationDto object, {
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
    required RecordSupervisorQualificationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSupervisorQualificationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSupervisorQualificationDtoBuilder();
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
