//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'escalation_record_dto.g.dart';

/// EscalationRecordDto
///
/// Properties:
/// * [id]
/// * [incidentId]
/// * [authorityClass]
/// * [escalatedAt]
@BuiltValue()
abstract class EscalationRecordDto
    implements Built<EscalationRecordDto, EscalationRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'incidentId')
  String get incidentId;

  @BuiltValueField(wireName: r'authorityClass')
  String get authorityClass;

  @BuiltValueField(wireName: r'escalatedAt')
  DateTime get escalatedAt;

  EscalationRecordDto._();

  factory EscalationRecordDto([void updates(EscalationRecordDtoBuilder b)]) =
      _$EscalationRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EscalationRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EscalationRecordDto> get serializer =>
      _$EscalationRecordDtoSerializer();
}

class _$EscalationRecordDtoSerializer
    implements PrimitiveSerializer<EscalationRecordDto> {
  @override
  final Iterable<Type> types = const [
    EscalationRecordDto,
    _$EscalationRecordDto,
  ];

  @override
  final String wireName = r'EscalationRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EscalationRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'incidentId';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'authorityClass';
    yield serializers.serialize(
      object.authorityClass,
      specifiedType: const FullType(String),
    );
    yield r'escalatedAt';
    yield serializers.serialize(
      object.escalatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EscalationRecordDto object, {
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
    required EscalationRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'incidentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'authorityClass':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityClass = valueDes;
          break;
        case r'escalatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.escalatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EscalationRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EscalationRecordDtoBuilder();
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
