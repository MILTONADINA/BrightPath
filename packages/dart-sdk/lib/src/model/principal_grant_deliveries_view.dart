//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/principal_grant_delivery_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_grant_deliveries_view.g.dart';

/// PrincipalGrantDeliveriesView
///
/// Properties:
/// * [grantStatus]
/// * [deliveries]
@BuiltValue()
abstract class PrincipalGrantDeliveriesView
    implements
        Built<
          PrincipalGrantDeliveriesView,
          PrincipalGrantDeliveriesViewBuilder
        > {
  @BuiltValueField(wireName: r'grant_status')
  String get grantStatus;

  @BuiltValueField(wireName: r'deliveries')
  BuiltList<PrincipalGrantDeliveryView> get deliveries;

  PrincipalGrantDeliveriesView._();

  factory PrincipalGrantDeliveriesView([
    void updates(PrincipalGrantDeliveriesViewBuilder b),
  ]) = _$PrincipalGrantDeliveriesView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalGrantDeliveriesViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalGrantDeliveriesView> get serializer =>
      _$PrincipalGrantDeliveriesViewSerializer();
}

class _$PrincipalGrantDeliveriesViewSerializer
    implements PrimitiveSerializer<PrincipalGrantDeliveriesView> {
  @override
  final Iterable<Type> types = const [
    PrincipalGrantDeliveriesView,
    _$PrincipalGrantDeliveriesView,
  ];

  @override
  final String wireName = r'PrincipalGrantDeliveriesView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalGrantDeliveriesView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grant_status';
    yield serializers.serialize(
      object.grantStatus,
      specifiedType: const FullType(String),
    );
    yield r'deliveries';
    yield serializers.serialize(
      object.deliveries,
      specifiedType: const FullType(BuiltList, [
        FullType(PrincipalGrantDeliveryView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalGrantDeliveriesView object, {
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
    required PrincipalGrantDeliveriesViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grant_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantStatus = valueDes;
          break;
        case r'deliveries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrincipalGrantDeliveryView),
                    ]),
                  )
                  as BuiltList<PrincipalGrantDeliveryView>;
          result.deliveries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalGrantDeliveriesView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalGrantDeliveriesViewBuilder();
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
