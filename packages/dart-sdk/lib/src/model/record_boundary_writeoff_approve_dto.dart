//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_writeoff_approve_dto.g.dart';

/// RecordBoundaryWriteoffApproveDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same approval
@BuiltValue()
abstract class RecordBoundaryWriteoffApproveDto
    implements
        Built<
          RecordBoundaryWriteoffApproveDto,
          RecordBoundaryWriteoffApproveDtoBuilder
        > {
  /// Client intent; a replay returns the same approval
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordBoundaryWriteoffApproveDto._();

  factory RecordBoundaryWriteoffApproveDto([
    void updates(RecordBoundaryWriteoffApproveDtoBuilder b),
  ]) = _$RecordBoundaryWriteoffApproveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryWriteoffApproveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryWriteoffApproveDto> get serializer =>
      _$RecordBoundaryWriteoffApproveDtoSerializer();
}

class _$RecordBoundaryWriteoffApproveDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryWriteoffApproveDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryWriteoffApproveDto,
    _$RecordBoundaryWriteoffApproveDto,
  ];

  @override
  final String wireName = r'RecordBoundaryWriteoffApproveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryWriteoffApproveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryWriteoffApproveDto object, {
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
    required RecordBoundaryWriteoffApproveDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryWriteoffApproveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryWriteoffApproveDtoBuilder();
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
