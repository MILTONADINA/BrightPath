//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_assignment_end_dto.g.dart';

/// RecordBoundaryAssignmentEndDto
///
/// Properties:
/// * [intentId]
/// * [baseVersionNo]
/// * [effectiveTo] - Last day the assignment holds
@BuiltValue()
abstract class RecordBoundaryAssignmentEndDto
    implements
        Built<
          RecordBoundaryAssignmentEndDto,
          RecordBoundaryAssignmentEndDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  /// Last day the assignment holds
  @BuiltValueField(wireName: r'effective_to')
  String get effectiveTo;

  RecordBoundaryAssignmentEndDto._();

  factory RecordBoundaryAssignmentEndDto([
    void updates(RecordBoundaryAssignmentEndDtoBuilder b),
  ]) = _$RecordBoundaryAssignmentEndDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryAssignmentEndDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryAssignmentEndDto> get serializer =>
      _$RecordBoundaryAssignmentEndDtoSerializer();
}

class _$RecordBoundaryAssignmentEndDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryAssignmentEndDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryAssignmentEndDto,
    _$RecordBoundaryAssignmentEndDto,
  ];

  @override
  final String wireName = r'RecordBoundaryAssignmentEndDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryAssignmentEndDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryAssignmentEndDto object, {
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
    required RecordBoundaryAssignmentEndDtoBuilder result,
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryAssignmentEndDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryAssignmentEndDtoBuilder();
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
