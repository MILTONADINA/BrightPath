//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_cohort_supersede_dto.g.dart';

/// RecordBoundaryCohortSupersedeDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same version
/// * [calendarVersionId] - Published calendar version (the academic period)
/// * [name]
/// * [levelCode] - Code of an active grade level of this school
/// * [capacity]
/// * [baseVersionNo] - Version number the editor reviewed
@BuiltValue()
abstract class RecordBoundaryCohortSupersedeDto
    implements
        Built<
          RecordBoundaryCohortSupersedeDto,
          RecordBoundaryCohortSupersedeDtoBuilder
        > {
  /// Client intent; a replay returns the same version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Published calendar version (the academic period)
  @BuiltValueField(wireName: r'calendar_version_id')
  String get calendarVersionId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Code of an active grade level of this school
  @BuiltValueField(wireName: r'level_code')
  String get levelCode;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  /// Version number the editor reviewed
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  RecordBoundaryCohortSupersedeDto._();

  factory RecordBoundaryCohortSupersedeDto([
    void updates(RecordBoundaryCohortSupersedeDtoBuilder b),
  ]) = _$RecordBoundaryCohortSupersedeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCohortSupersedeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCohortSupersedeDto> get serializer =>
      _$RecordBoundaryCohortSupersedeDtoSerializer();
}

class _$RecordBoundaryCohortSupersedeDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCohortSupersedeDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCohortSupersedeDto,
    _$RecordBoundaryCohortSupersedeDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCohortSupersedeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCohortSupersedeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'calendar_version_id';
    yield serializers.serialize(
      object.calendarVersionId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'level_code';
    yield serializers.serialize(
      object.levelCode,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCohortSupersedeDto object, {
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
    required RecordBoundaryCohortSupersedeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'calendar_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarVersionId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'level_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.levelCode = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCohortSupersedeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCohortSupersedeDtoBuilder();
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
