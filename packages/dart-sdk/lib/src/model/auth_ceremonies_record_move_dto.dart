//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_record_move_dto.g.dart';

/// AuthCeremoniesRecordMoveDto
///
/// Properties:
/// * [recordType]
/// * [recordId]
/// * [settled]
/// * [settledReassignmentApproved]
@BuiltValue()
abstract class AuthCeremoniesRecordMoveDto
    implements
        Built<AuthCeremoniesRecordMoveDto, AuthCeremoniesRecordMoveDtoBuilder> {
  @BuiltValueField(wireName: r'record_type')
  String get recordType;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'settled')
  bool get settled;

  @BuiltValueField(wireName: r'settled_reassignment_approved')
  bool? get settledReassignmentApproved;

  AuthCeremoniesRecordMoveDto._();

  factory AuthCeremoniesRecordMoveDto([
    void updates(AuthCeremoniesRecordMoveDtoBuilder b),
  ]) = _$AuthCeremoniesRecordMoveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesRecordMoveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesRecordMoveDto> get serializer =>
      _$AuthCeremoniesRecordMoveDtoSerializer();
}

class _$AuthCeremoniesRecordMoveDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesRecordMoveDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesRecordMoveDto,
    _$AuthCeremoniesRecordMoveDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesRecordMoveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesRecordMoveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'record_type';
    yield serializers.serialize(
      object.recordType,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(bool),
    );
    if (object.settledReassignmentApproved != null) {
      yield r'settled_reassignment_approved';
      yield serializers.serialize(
        object.settledReassignmentApproved,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesRecordMoveDto object, {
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
    required AuthCeremoniesRecordMoveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'record_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordType = valueDes;
          break;
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.settled = valueDes;
          break;
        case r'settled_reassignment_approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.settledReassignmentApproved = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesRecordMoveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesRecordMoveDtoBuilder();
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
