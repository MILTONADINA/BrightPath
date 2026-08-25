//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_transfer_request_dto.g.dart';

/// PrincipalTransferRequestDto
///
/// Properties:
/// * [schoolId] - School (organizations row) the transfer targets
/// * [requestedPrincipalId] - User id of the principal to transfer TO
/// * [currentPrincipalId] - User id of the current principal (transfer FROM)
/// * [reason] - Reason for the transfer request
/// * [effectiveDate] - Effective date (ISO). Defaults to now when omitted.
@BuiltValue()
abstract class PrincipalTransferRequestDto
    implements
        Built<PrincipalTransferRequestDto, PrincipalTransferRequestDtoBuilder> {
  /// School (organizations row) the transfer targets
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  /// User id of the principal to transfer TO
  @BuiltValueField(wireName: r'requestedPrincipalId')
  String get requestedPrincipalId;

  /// User id of the current principal (transfer FROM)
  @BuiltValueField(wireName: r'currentPrincipalId')
  String? get currentPrincipalId;

  /// Reason for the transfer request
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Effective date (ISO). Defaults to now when omitted.
  @BuiltValueField(wireName: r'effectiveDate')
  String? get effectiveDate;

  PrincipalTransferRequestDto._();

  factory PrincipalTransferRequestDto([
    void updates(PrincipalTransferRequestDtoBuilder b),
  ]) = _$PrincipalTransferRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalTransferRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalTransferRequestDto> get serializer =>
      _$PrincipalTransferRequestDtoSerializer();
}

class _$PrincipalTransferRequestDtoSerializer
    implements PrimitiveSerializer<PrincipalTransferRequestDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalTransferRequestDto,
    _$PrincipalTransferRequestDto,
  ];

  @override
  final String wireName = r'PrincipalTransferRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalTransferRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'requestedPrincipalId';
    yield serializers.serialize(
      object.requestedPrincipalId,
      specifiedType: const FullType(String),
    );
    if (object.currentPrincipalId != null) {
      yield r'currentPrincipalId';
      yield serializers.serialize(
        object.currentPrincipalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveDate != null) {
      yield r'effectiveDate';
      yield serializers.serialize(
        object.effectiveDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalTransferRequestDto object, {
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
    required PrincipalTransferRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'requestedPrincipalId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedPrincipalId = valueDes;
          break;
        case r'currentPrincipalId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPrincipalId = valueDes;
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
        case r'effectiveDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalTransferRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalTransferRequestDtoBuilder();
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
