//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_data_erasure_dto.g.dart';

/// RequestDataErasureDto
///
/// Properties:
/// * [userId] - User identifier
/// * [caseId] - ERASURE rights case for this person that the school has decided GRANTED or PARTIAL and is fulfilling. Attendance, grades and financial records are always retained.
/// * [reason] - Reason for data erasure request
@BuiltValue()
abstract class RequestDataErasureDto
    implements Built<RequestDataErasureDto, RequestDataErasureDtoBuilder> {
  /// User identifier
  @BuiltValueField(wireName: r'userId')
  String get userId;

  /// ERASURE rights case for this person that the school has decided GRANTED or PARTIAL and is fulfilling. Attendance, grades and financial records are always retained.
  @BuiltValueField(wireName: r'caseId')
  String get caseId;

  /// Reason for data erasure request
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  RequestDataErasureDto._();

  factory RequestDataErasureDto([
    void updates(RequestDataErasureDtoBuilder b),
  ]) = _$RequestDataErasureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestDataErasureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestDataErasureDto> get serializer =>
      _$RequestDataErasureDtoSerializer();
}

class _$RequestDataErasureDtoSerializer
    implements PrimitiveSerializer<RequestDataErasureDto> {
  @override
  final Iterable<Type> types = const [
    RequestDataErasureDto,
    _$RequestDataErasureDto,
  ];

  @override
  final String wireName = r'RequestDataErasureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestDataErasureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'caseId';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestDataErasureDto object, {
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
    required RequestDataErasureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'caseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestDataErasureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestDataErasureDtoBuilder();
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
