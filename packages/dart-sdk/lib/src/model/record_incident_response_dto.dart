//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/incident_report_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_incident_response_dto.g.dart';

/// RecordIncidentResponseDto
///
/// Properties:
/// * [incident]
/// * [duplicate] - True when the stored report was returned
@BuiltValue()
abstract class RecordIncidentResponseDto
    implements
        Built<RecordIncidentResponseDto, RecordIncidentResponseDtoBuilder> {
  @BuiltValueField(wireName: r'incident')
  IncidentReportDto get incident;

  /// True when the stored report was returned
  @BuiltValueField(wireName: r'duplicate')
  bool get duplicate;

  RecordIncidentResponseDto._();

  factory RecordIncidentResponseDto([
    void updates(RecordIncidentResponseDtoBuilder b),
  ]) = _$RecordIncidentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordIncidentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordIncidentResponseDto> get serializer =>
      _$RecordIncidentResponseDtoSerializer();
}

class _$RecordIncidentResponseDtoSerializer
    implements PrimitiveSerializer<RecordIncidentResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecordIncidentResponseDto,
    _$RecordIncidentResponseDto,
  ];

  @override
  final String wireName = r'RecordIncidentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordIncidentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident';
    yield serializers.serialize(
      object.incident,
      specifiedType: const FullType(IncidentReportDto),
    );
    yield r'duplicate';
    yield serializers.serialize(
      object.duplicate,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordIncidentResponseDto object, {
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
    required RecordIncidentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IncidentReportDto),
                  )
                  as IncidentReportDto;
          result.incident.replace(valueDes);
          break;
        case r'duplicate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordIncidentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordIncidentResponseDtoBuilder();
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
