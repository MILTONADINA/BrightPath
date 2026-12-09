//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_claim_dto.g.dart';

/// LmsOfflineClaimDto
///
/// Properties:
/// * [operation]
/// * [verified]
/// * [enabled]
/// * [productionReady]
/// * [blockers]
@BuiltValue()
abstract class LmsOfflineClaimDto
    implements Built<LmsOfflineClaimDto, LmsOfflineClaimDtoBuilder> {
  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'verified')
  bool get verified;

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  @BuiltValueField(wireName: r'production_ready')
  bool get productionReady;

  @BuiltValueField(wireName: r'blockers')
  BuiltList<String> get blockers;

  LmsOfflineClaimDto._();

  factory LmsOfflineClaimDto([void updates(LmsOfflineClaimDtoBuilder b)]) =
      _$LmsOfflineClaimDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineClaimDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineClaimDto> get serializer =>
      _$LmsOfflineClaimDtoSerializer();
}

class _$LmsOfflineClaimDtoSerializer
    implements PrimitiveSerializer<LmsOfflineClaimDto> {
  @override
  final Iterable<Type> types = const [LmsOfflineClaimDto, _$LmsOfflineClaimDto];

  @override
  final String wireName = r'LmsOfflineClaimDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineClaimDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'production_ready';
    yield serializers.serialize(
      object.productionReady,
      specifiedType: const FullType(bool),
    );
    yield r'blockers';
    yield serializers.serialize(
      object.blockers,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineClaimDto object, {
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
    required LmsOfflineClaimDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'production_ready':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.productionReady = valueDes;
          break;
        case r'blockers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.blockers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineClaimDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineClaimDtoBuilder();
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
