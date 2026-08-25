//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_prefect_duty_dto.g.dart';

/// AssignPrefectDutyDto
///
/// Properties:
/// * [id] - Client-generated replay identifier
/// * [prefectId] - Prefect identifier
/// * [duty] - Duty description
/// * [dutyDate] - Duty date in ISO 8601 format
/// * [shift] - Duty shift
/// * [notes] - Additional notes
@BuiltValue()
abstract class AssignPrefectDutyDto
    implements Built<AssignPrefectDutyDto, AssignPrefectDutyDtoBuilder> {
  /// Client-generated replay identifier
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Prefect identifier
  @BuiltValueField(wireName: r'prefect_id')
  String get prefectId;

  /// Duty description
  @BuiltValueField(wireName: r'duty')
  String get duty;

  /// Duty date in ISO 8601 format
  @BuiltValueField(wireName: r'duty_date')
  String get dutyDate;

  /// Duty shift
  @BuiltValueField(wireName: r'shift')
  String? get shift;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  AssignPrefectDutyDto._();

  factory AssignPrefectDutyDto([void updates(AssignPrefectDutyDtoBuilder b)]) =
      _$AssignPrefectDutyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignPrefectDutyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignPrefectDutyDto> get serializer =>
      _$AssignPrefectDutyDtoSerializer();
}

class _$AssignPrefectDutyDtoSerializer
    implements PrimitiveSerializer<AssignPrefectDutyDto> {
  @override
  final Iterable<Type> types = const [
    AssignPrefectDutyDto,
    _$AssignPrefectDutyDto,
  ];

  @override
  final String wireName = r'AssignPrefectDutyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignPrefectDutyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'prefect_id';
    yield serializers.serialize(
      object.prefectId,
      specifiedType: const FullType(String),
    );
    yield r'duty';
    yield serializers.serialize(
      object.duty,
      specifiedType: const FullType(String),
    );
    yield r'duty_date';
    yield serializers.serialize(
      object.dutyDate,
      specifiedType: const FullType(String),
    );
    if (object.shift != null) {
      yield r'shift';
      yield serializers.serialize(
        object.shift,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignPrefectDutyDto object, {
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
    required AssignPrefectDutyDtoBuilder result,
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
        case r'prefect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prefectId = valueDes;
          break;
        case r'duty':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.duty = valueDes;
          break;
        case r'duty_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dutyDate = valueDes;
          break;
        case r'shift':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.shift = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignPrefectDutyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignPrefectDutyDtoBuilder();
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
