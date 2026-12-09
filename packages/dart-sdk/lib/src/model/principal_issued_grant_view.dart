//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/principal_grant_row_view.dart';
import 'package:brightpath_api/src/model/principal_grant_delivery_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_issued_grant_view.g.dart';

/// PrincipalIssuedGrantView
///
/// Properties:
/// * [grant]
/// * [replayed]
/// * [delivery]
@BuiltValue()
abstract class PrincipalIssuedGrantView
    implements
        Built<PrincipalIssuedGrantView, PrincipalIssuedGrantViewBuilder> {
  @BuiltValueField(wireName: r'grant')
  PrincipalGrantRowView get grant;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'delivery')
  PrincipalGrantDeliveryView? get delivery;

  PrincipalIssuedGrantView._();

  factory PrincipalIssuedGrantView([
    void updates(PrincipalIssuedGrantViewBuilder b),
  ]) = _$PrincipalIssuedGrantView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalIssuedGrantViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalIssuedGrantView> get serializer =>
      _$PrincipalIssuedGrantViewSerializer();
}

class _$PrincipalIssuedGrantViewSerializer
    implements PrimitiveSerializer<PrincipalIssuedGrantView> {
  @override
  final Iterable<Type> types = const [
    PrincipalIssuedGrantView,
    _$PrincipalIssuedGrantView,
  ];

  @override
  final String wireName = r'PrincipalIssuedGrantView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalIssuedGrantView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grant';
    yield serializers.serialize(
      object.grant,
      specifiedType: const FullType(PrincipalGrantRowView),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'delivery';
    yield object.delivery == null
        ? null
        : serializers.serialize(
            object.delivery,
            specifiedType: const FullType.nullable(PrincipalGrantDeliveryView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalIssuedGrantView object, {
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
    required PrincipalIssuedGrantViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PrincipalGrantRowView),
                  )
                  as PrincipalGrantRowView;
          result.grant.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'delivery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PrincipalGrantDeliveryView,
                    ),
                  )
                  as PrincipalGrantDeliveryView?;
          if (valueDes == null) continue;
          result.delivery.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalIssuedGrantView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalIssuedGrantViewBuilder();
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
